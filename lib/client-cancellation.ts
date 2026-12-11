import "server-only";

import { zonedToUtc } from "@/lib/availability";
import { TransitionError, transitionBooking } from "@/lib/booking-transitions";
import { computeCancellationRefund } from "@/lib/cancellation";
import { notifyBookingCancelled } from "@/lib/notifications";
import { getPaymentSummary, refundBooking } from "@/lib/payments/refunds";
import { createAdminClient } from "@/lib/supabase/admin";

/** Statuts qu'un client peut annuler lui-même (MANUEL §7.3). */
const CANCELLABLE = new Set(["requested", "confirmed"]);

export type CancellationPreview = {
  allowed: boolean;
  /** Raison affichée si l'annulation en ligne n'est pas possible. */
  reason?: string;
  refundCents: number;
  feeCents: number;
  late: boolean;
  cancellationHours: number;
};

async function load(bookingId: string) {
  const db = createAdminClient();
  const [{ data: booking }, { data: settings }] = await Promise.all([
    db
      .from("bookings")
      .select("id, status, scheduled_date, start_time, late_cancel_fee_cents")
      .eq("id", bookingId)
      .maybeSingle(),
    db.from("settings").select("cancellation_hours").single(),
  ]);
  return { booking, cancellationHours: settings?.cancellation_hours ?? 48 };
}

/** Remboursement applicable si le client annule maintenant (aperçu avant confirmation). */
export async function previewClientCancellation(
  bookingId: string,
  now = new Date(),
): Promise<CancellationPreview> {
  const { booking, cancellationHours } = await load(bookingId);
  const none = { refundCents: 0, feeCents: 0, late: false, cancellationHours };
  if (!booking) return { ...none, allowed: false, reason: "Réservation introuvable." };
  if (!CANCELLABLE.has(booking.status)) {
    return {
      ...none,
      allowed: false,
      reason: "Cette réservation ne peut plus être annulée en ligne.",
    };
  }
  const startsAt = zonedToUtc(booking.scheduled_date, booking.start_time);
  if (startsAt.getTime() <= now.getTime()) {
    return { ...none, allowed: false, reason: "Le rendez-vous est déjà commencé ou passé." };
  }
  const { refundableCents } = await getPaymentSummary(bookingId);
  const result = computeCancellationRefund({
    refundableCents,
    lateCancelFeeCents: booking.late_cancel_fee_cents,
    startsAt,
    now,
    cancellationHours,
  });
  return { allowed: true, ...result, cancellationHours };
}

export class ClientCancellationError extends Error {}

/**
 * Annulation par le client (compte ou lien de suivi). Le montant remboursé est recalculé
 * ici, au moment de l'annulation, jamais repris du navigateur.
 */
export async function cancelByClient(
  bookingId: string,
  actorId: string | null,
): Promise<{ refundCents: number; feeCents: number; refundFailed: boolean }> {
  const preview = await previewClientCancellation(bookingId);
  if (!preview.allowed) throw new ClientCancellationError(preview.reason);

  try {
    await transitionBooking(
      bookingId,
      "cancelled",
      { kind: "client", id: actorId },
      { reason: "Annulée par le client", payload: { late: preview.late } },
    );
  } catch (error) {
    if (error instanceof TransitionError) {
      throw new ClientCancellationError("Cette réservation vient de changer. Rechargez la page.");
    }
    throw error;
  }

  let refundFailed = false;
  if (preview.refundCents > 0) {
    try {
      await refundBooking({
        bookingId,
        amountCents: preview.refundCents,
        reason: preview.late ? "Annulation tardive par le client" : "Annulation par le client",
        actorId,
      });
    } catch (error) {
      // L'annulation reste valide ; l'admin voit l'échec dans l'historique et rembourse.
      console.error("[annulation client] remboursement échoué :", error);
      refundFailed = true;
      await createAdminClient()
        .from("audit_log")
        .insert({
          action: "payment.refund_failed",
          entity: "bookings",
          entity_id: bookingId,
          payload: { amount_cents: preview.refundCents, error: String(error).slice(0, 500) },
        });
    }
  }

  await notifyBookingCancelled(bookingId, {
    refundCents: preview.refundCents,
    feeCents: preview.feeCents,
  });
  return { refundCents: preview.refundCents, feeCents: preview.feeCents, refundFailed };
}

/** Message montré au client après l'annulation. */
export function cancellationMessage(result: {
  refundCents: number;
  refundFailed: boolean;
}): string {
  if (result.refundCents === 0)
    return "Votre réservation est annulée. Un courriel de confirmation vous a été envoyé.";
  const amount = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(
    result.refundCents / 100,
  );
  return result.refundFailed
    ? `Votre réservation est annulée. Le remboursement de ${amount} sera traité par notre équipe sous peu.`
    : `Votre réservation est annulée. Remboursement de ${amount} en cours sur votre carte (5 à 10 jours ouvrables selon votre banque).`;
}
