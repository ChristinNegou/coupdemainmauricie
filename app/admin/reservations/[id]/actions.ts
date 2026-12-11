"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { validateRequestedSlot, zonedToUtc } from "@/lib/availability";
import { requireAdmin } from "@/lib/auth";
import { TransitionError, transitionBooking } from "@/lib/booking-transitions";
import type { BookingStatus } from "@/lib/booking-status";
import { computeCancellationRefund } from "@/lib/cancellation";
import { getFreshAvailability } from "@/lib/data/availability";
import { formatCentsExact } from "@/lib/format";
import { issueInvoice } from "@/lib/invoices/issue";
import { parseMoneyToCents } from "@/lib/money-input";
import {
  notifyBookingCancelled,
  notifyBookingConfirmed,
  notifyBookingRejected,
  notifyBookingRescheduled,
  notifyRefundIssued,
} from "@/lib/notifications";
import { getPaymentSummary, RefundError, refundBooking } from "@/lib/payments/refunds";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Actions admin sur une réservation. Chacune : rôle admin revérifié, entrées validées
 * (Zod), transition via transitionBooking() (audit inclus), montants calculés ici.
 * Courriel au client (et à l'admin pour les annulations) envoyé après la réponse (after).
 */

const id = z.uuid();
const reason = z.string().trim().min(3, "Indiquez un motif.").max(500);

function failure(error: unknown, fallback: string): ActionResult {
  if (error instanceof TransitionError || error instanceof RefundError) {
    return { ok: false, message: error.message };
  }
  console.error("[admin]", error);
  return { ok: false, message: fallback };
}

async function loadBooking(bookingId: string) {
  const { data } = await createAdminClient()
    .from("bookings")
    .select("id, status, scheduled_date, start_time, estimated_hours, late_cancel_fee_cents")
    .eq("id", bookingId)
    .maybeSingle();
  return data;
}

/** Transition simple, sans effet sur l'argent. */
async function simpleTransition(
  bookingId: string,
  to: BookingStatus,
  okMessage: string,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!id.safeParse(bookingId).success) return { ok: false, message: "Réservation invalide." };
  try {
    await transitionBooking(bookingId, to, { kind: "admin", id: admin.id });
    refresh();
    return { ok: true, message: okMessage };
  } catch (error) {
    return failure(error, "Action impossible. Réessayez.");
  }
}

export async function confirmBooking(bookingId: string) {
  const result = await simpleTransition(
    bookingId,
    "confirmed",
    "Réservation confirmée. Le client reçoit un courriel avec le rendez-vous.",
  );
  if (result.ok) after(() => notifyBookingConfirmed(bookingId));
  return result;
}

export async function startBooking(bookingId: string) {
  return simpleTransition(bookingId, "in_progress", "Travail commencé.");
}

/** Fin du travail : prix fixe déjà payé → la réservation passe directement à « payée ». */
export async function completeBooking(bookingId: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!id.safeParse(bookingId).success) return { ok: false, message: "Réservation invalide." };
  try {
    await transitionBooking(bookingId, "completed", { kind: "admin", id: admin.id });
    await transitionBooking(bookingId, "paid", { kind: "system" });
    refresh();
    return { ok: true, message: "Travail terminé. La réservation est payée." };
  } catch (error) {
    return failure(error, "Action impossible. Réessayez.");
  }
}

/** Refus : remboursement complet (MANUEL §4 étape B). */
export async function rejectBooking(bookingId: string, motif: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.object({ bookingId: id, motif: reason }).safeParse({ bookingId, motif });
  if (!parsed.success) return { ok: false, message: "Indiquez un motif de refus." };
  const { refundableCents } = await getPaymentSummary(bookingId);
  let transitioned = false;
  try {
    await transitionBooking(
      bookingId,
      "rejected",
      { kind: "admin", id: admin.id },
      {
        reason: parsed.data.motif,
      },
    );
    transitioned = true;
    const { refundedCents } = await refundBooking({
      bookingId,
      amountCents: null,
      reason: `Refus : ${parsed.data.motif}`,
      actorId: admin.id,
    });
    refresh();
    after(() => notifyBookingRejected(bookingId, refundedCents));
    return { ok: true, message: `Demande refusée. ${formatRefund(refundedCents)}` };
  } catch (error) {
    refresh();
    // Refus enregistré mais remboursement échoué : le client est avisé du montant prévu,
    // que l'admin rembourse ensuite depuis « Rembourser ».
    if (transitioned) after(() => notifyBookingRejected(bookingId, refundableCents));
    return failure(
      error,
      "Le refus est enregistré, mais le remboursement a échoué : faites-le depuis « Rembourser ».",
    );
  }
}

/** Montant que la politique d'annulation rembourserait maintenant. */
export async function previewCancellation(bookingId: string) {
  await requireAdmin();
  const booking = await loadBooking(bookingId);
  if (!booking) return null;
  const [{ data: settings }, summary] = await Promise.all([
    createAdminClient().from("settings").select("cancellation_hours").single(),
    getPaymentSummary(bookingId),
  ]);
  return computeCancellationRefund({
    refundableCents: summary.refundableCents,
    lateCancelFeeCents: booking.late_cancel_fee_cents,
    startsAt: zonedToUtc(booking.scheduled_date, booking.start_time),
    now: new Date(),
    cancellationHours: settings?.cancellation_hours ?? 48,
  });
}

const cancelSchema = z.object({
  bookingId: id,
  motif: reason,
  mode: z.enum(["politique", "complet", "aucun"]),
});

/** Annulation par l'admin : remboursement selon la politique, complet ou aucun. */
export async function cancelBooking(input: z.input<typeof cancelSchema>): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Indiquez un motif d'annulation." };
  const { bookingId, motif, mode } = parsed.data;

  let notify: { refundCents: number; feeCents: number } | null = null;
  try {
    const preview = await previewCancellation(bookingId);
    if (!preview) return { ok: false, message: "Réservation introuvable." };
    const { refundableCents } = await getPaymentSummary(bookingId);
    await transitionBooking(
      bookingId,
      "cancelled",
      { kind: "admin", id: admin.id },
      {
        reason: motif,
        payload: { refund_mode: mode, late: preview.late },
      },
    );
    const amountCents = mode === "aucun" ? 0 : mode === "complet" ? null : preview.refundCents;
    const intended = amountCents ?? refundableCents;
    notify = { refundCents: intended, feeCents: refundableCents - intended };
    const { refundedCents } = await refundBooking({
      bookingId,
      amountCents,
      reason: `Annulation : ${motif}`,
      actorId: admin.id,
    });
    refresh();
    const sent = { refundCents: refundedCents, feeCents: refundableCents - refundedCents };
    after(() => notifyBookingCancelled(bookingId, sent));
    return { ok: true, message: `Réservation annulée. ${formatRefund(refundedCents)}` };
  } catch (error) {
    refresh();
    const pending = notify;
    if (pending) after(() => notifyBookingCancelled(bookingId, pending));
    return failure(
      error,
      "L'annulation est enregistrée, mais le remboursement a échoué : faites-le depuis « Rembourser ».",
    );
  }
}

const refundSchema = z.object({
  bookingId: id,
  montant: z.string().trim().min(1, "Indiquez un montant."),
  motif: reason,
});

/** Remboursement total ou partiel, avec motif. */
export async function refundAction(
  input: z.input<typeof refundSchema>,
): Promise<ActionResult<"montant" | "motif">> {
  const admin = await requireAdmin();
  const parsed = refundSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Vérifiez le montant et le motif.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  const cents = parseMoneyToCents(parsed.data.montant);
  if (cents === null || cents <= 0) {
    return {
      ok: false,
      message: "Montant invalide.",
      fieldErrors: { montant: ["Montant invalide (ex. 50 ou 49,99)."] },
    };
  }
  try {
    const { refundedCents } = await refundBooking({
      bookingId: parsed.data.bookingId,
      amountCents: cents,
      reason: parsed.data.motif,
      actorId: admin.id,
    });
    refresh();
    after(() => notifyRefundIssued(parsed.data.bookingId, refundedCents));
    return { ok: true, message: formatRefund(refundedCents) };
  } catch (error) {
    return failure(error, "Le remboursement a échoué. Vérifiez dans Stripe et réessayez.");
  }
}

const rescheduleSchema = z.object({
  bookingId: id,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
  heure: z.string().regex(/^\d{2}:\d{2}$/, "Heure invalide."),
});

/** Reprogrammer (date/heure) : mêmes règles d'ouverture et de capacité que la réservation. */
export async function rescheduleBooking(
  input: z.input<typeof rescheduleSchema>,
): Promise<ActionResult<"date" | "heure">> {
  const admin = await requireAdmin();
  const parsed = rescheduleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Vérifiez la date et l'heure.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  const { bookingId, date, heure } = parsed.data;
  const booking = await loadBooking(bookingId);
  if (!booking) return { ok: false, message: "Réservation introuvable." };

  // Heures d'ouverture et durée (le préavis minimum ne s'applique pas à l'admin).
  const availability = await getFreshAvailability(date);
  const slotError = validateRequestedSlot(date, heure, {
    now: new Date(),
    rules: availability.rules,
    blackouts: new Set(availability.blackouts),
    bookedCounts: new Map(), // la capacité est vérifiée en base, sans compter cette réservation
    minNoticeHours: 0,
    horizonDays: 366,
    estimatedHours: Number(booking.estimated_hours),
  });
  if (slotError) return { ok: false, message: slotError };

  const db = createAdminClient();
  const { error } = await db.rpc("reschedule_booking", {
    p_booking_id: bookingId,
    p_scheduled_date: date,
    p_start_time: heure,
  });
  if (error) {
    const messages: Record<string, string> = {
      day_full: "Cette journée est complète.",
      date_unavailable: "L'entreprise est fermée à cette date.",
      invalid_status: "Seules les réservations demandées ou confirmées peuvent être reprogrammées.",
    };
    const key = Object.keys(messages).find((k) => error.message.includes(k));
    return { ok: false, message: key ? messages[key] : "Reprogrammation impossible." };
  }
  await db.from("audit_log").insert({
    actor_id: admin.id,
    action: "booking.rescheduled",
    entity: "bookings",
    entity_id: bookingId,
    payload: {
      from: { date: booking.scheduled_date, time: booking.start_time },
      to: { date, time: heure },
    },
  });
  // Nouveau rappel de la veille pour la nouvelle date.
  await db.from("bookings").update({ reminder_sent_at: null }).eq("id", bookingId);
  refresh();
  after(() => notifyBookingRescheduled(bookingId));
  return { ok: true, message: "Réservation reprogrammée. Le client reçoit la nouvelle date." };
}

/** (Re)génère la facture d'une réservation payée (si l'émission automatique a échoué). */
export async function generateInvoice(bookingId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!id.safeParse(bookingId).success) return { ok: false, message: "Réservation invalide." };
  const { paidCents } = await getPaymentSummary(bookingId);
  if (paidCents <= 0) return { ok: false, message: "Aucun paiement reçu pour cette réservation." };
  try {
    const invoice = await issueInvoice(bookingId);
    refresh();
    return { ok: true, message: `Facture ${invoice.invoiceNumber} générée.` };
  } catch (error) {
    console.error("[facture]", error);
    return { ok: false, message: "La facture n'a pas pu être générée. Réessayez." };
  }
}

/** Notes internes (jamais montrées au client). */
export async function saveAdminNotes(bookingId: string, notes: string): Promise<ActionResult> {
  await requireAdmin();
  const parsed = z
    .object({ bookingId: id, notes: z.string().max(5000) })
    .safeParse({ bookingId, notes });
  if (!parsed.success) return { ok: false, message: "Notes trop longues (5000 caractères max.)." };
  const { error } = await createAdminClient()
    .from("bookings")
    .update({ admin_notes: parsed.data.notes.trim() || null })
    .eq("id", bookingId);
  if (error) return { ok: false, message: "Enregistrement impossible." };
  refresh();
  return { ok: true, message: "Notes enregistrées." };
}

function formatRefund(cents: number): string {
  if (cents === 0) return "Aucun remboursement.";
  return `Remboursement de ${formatCentsExact(cents)} envoyé à Stripe.`;
}
