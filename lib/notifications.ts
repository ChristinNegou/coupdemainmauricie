import "server-only";

import { createElement } from "react";
import { render } from "react-email";

import { BookingEmail } from "@/emails/booking-email";
import { manageBookingUrl } from "@/lib/booking-links";
import { addDays, todayInZone, zonedToUtc } from "@/lib/availability";
import {
  bookingCancelledAdminEmail,
  bookingCancelledClientEmail,
  bookingConfirmedEmail,
  bookingPaidAdminEmail,
  bookingPaidClientEmail,
  bookingRejectedEmail,
  bookingReminderEmail,
  bookingRescheduledEmail,
  refundIssuedEmail,
  type EmailBooking,
  type EmailContent,
  type EmailContext,
} from "@/lib/email/booking-emails";
import { sendEmail, type OutgoingEmail } from "@/lib/email/send";
import { env } from "@/lib/env";
import { formatLongDate } from "@/lib/format";
import { buildIcs } from "@/lib/ics";
import { formatBookingAddress } from "@/lib/invoices/issue";
import { siteConfig } from "@/lib/site-config";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Courriels transactionnels (MANUEL §8). Un échec d'envoi ne fait jamais échouer
 * l'action métier : il est consigné dans audit_log (`email.failed`) pour suivi.
 */

type Loaded = { booking: EmailBooking; ctx: EmailContext; raw: RawBooking };
type RawBooking = { scheduled_date: string; start_time: string; estimated_hours: number };

async function load(bookingId: string): Promise<Loaded | null> {
  const db = createAdminClient();
  const [{ data: b }, { data: settings }] = await Promise.all([
    db.from("bookings").select("*, services(slug, name_fr)").eq("id", bookingId).maybeSingle(),
    db.from("settings").select("business_name, rbq_license_number, cancellation_hours").single(),
  ]);
  if (!b) return null;
  const service = b.services as { slug: string; name_fr: string } | null;
  return {
    raw: {
      scheduled_date: b.scheduled_date,
      start_time: b.start_time,
      estimated_hours: Number(b.estimated_hours),
    },
    booking: {
      id: b.id,
      number: b.booking_number,
      serviceName: service?.name_fr ?? "Service",
      serviceSlug: service?.slug ?? "",
      dateLabel: formatLongDate(b.scheduled_date),
      startTime: b.start_time,
      estimatedHours: Number(b.estimated_hours),
      workers: b.workers,
      address: formatBookingAddress(b),
      priceCents: b.price_cents,
      lateCancelFeeCents: b.late_cancel_fee_cents,
      cancellationHours: settings?.cancellation_hours ?? 48,
      contactName: b.contact_name,
      contactEmail: b.contact_email,
      contactPhone: b.contact_phone,
      description: b.description,
      hasAccount: b.client_id !== null,
      manageUrl: manageBookingUrl(b.id),
    },
    ctx: {
      siteUrl: env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, ""),
      businessName: settings?.business_name ?? siteConfig.name,
      rbqNumber: settings?.rbq_license_number ?? null,
    },
  };
}

async function deliver(
  bookingId: string,
  template: string,
  to: string,
  content: EmailContent,
  attachments?: OutgoingEmail["attachments"],
): Promise<boolean> {
  const db = createAdminClient();
  let ok = false;
  let failure: string | null = null;
  try {
    const element = createElement(BookingEmail, content.props);
    const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
    ({ ok } = await sendEmail({
      to,
      subject: content.subject,
      html,
      text,
      replyTo: env.ADMIN_NOTIFICATION_EMAIL,
      attachments,
    }));
    if (!ok) failure = "envoi refusé";
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
  }
  await db.from("audit_log").insert({
    action: ok ? "email.sent" : "email.failed",
    entity: "bookings",
    entity_id: bookingId,
    payload: { template, to, ...(failure ? { error: failure.slice(0, 500) } : {}) },
  });
  return ok;
}

async function calendarFile(
  loaded: Loaded,
): Promise<NonNullable<OutgoingEmail["attachments"]>[number]> {
  const db = createAdminClient();
  const { count } = await db
    .from("audit_log")
    .select("id", { count: "exact", head: true })
    .eq("entity_id", loaded.booking.id)
    .eq("action", "booking.rescheduled");
  const start = zonedToUtc(loaded.raw.scheduled_date, loaded.raw.start_time);
  const end = new Date(start.getTime() + Math.round(loaded.raw.estimated_hours * 60) * 60_000);
  const ics = buildIcs({
    uid: `${loaded.booking.id}@${siteConfig.domain}`,
    sequence: count ?? 0,
    start,
    end,
    summary: `${loaded.booking.serviceName} (${loaded.ctx.businessName})`,
    description: `Réservation ${loaded.booking.number}. Questions : ${siteConfig.phone}`,
    location: loaded.booking.address,
    organizerName: loaded.ctx.businessName,
    organizerEmail: siteConfig.email,
  });
  return {
    filename: `reservation-${loaded.booking.number}.ics`,
    content: Buffer.from(ics, "utf8"),
    contentType: "text/calendar; charset=utf-8; method=PUBLISH",
  };
}

async function safely(label: string, bookingId: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (error) {
    console.error(`[notifications] ${label} ${bookingId} :`, error);
    await createAdminClient()
      .from("audit_log")
      .insert({
        action: "email.failed",
        entity: "bookings",
        entity_id: bookingId,
        payload: { template: label, error: String(error).slice(0, 500) },
      });
  }
}

/** Paiement reçu : client (facture jointe) + admin. */
export async function notifyBookingPaid(
  bookingId: string,
  invoice: { invoiceNumber: string; pdf: Buffer } | null,
): Promise<void> {
  await safely("booking_paid", bookingId, async () => {
    const loaded = await load(bookingId);
    if (!loaded) return;
    const { booking, ctx } = loaded;
    await Promise.all([
      deliver(
        bookingId,
        "booking_paid_client",
        booking.contactEmail,
        bookingPaidClientEmail(booking, ctx),
        invoice
          ? [
              {
                filename: `facture-${invoice.invoiceNumber}.pdf`,
                content: invoice.pdf,
                contentType: "application/pdf",
              },
            ]
          : undefined,
      ),
      deliver(
        bookingId,
        "booking_paid_admin",
        env.ADMIN_NOTIFICATION_EMAIL,
        bookingPaidAdminEmail(booking, ctx),
      ),
    ]);
  });
}

export async function notifyBookingConfirmed(bookingId: string): Promise<void> {
  await safely("booking_confirmed", bookingId, async () => {
    const loaded = await load(bookingId);
    if (!loaded) return;
    await deliver(
      bookingId,
      "booking_confirmed",
      loaded.booking.contactEmail,
      bookingConfirmedEmail(loaded.booking, loaded.ctx),
      [await calendarFile(loaded)],
    );
  });
}

export async function notifyBookingRescheduled(bookingId: string): Promise<void> {
  await safely("booking_rescheduled", bookingId, async () => {
    const loaded = await load(bookingId);
    if (!loaded) return;
    await deliver(
      bookingId,
      "booking_rescheduled",
      loaded.booking.contactEmail,
      bookingRescheduledEmail(loaded.booking, loaded.ctx),
      [await calendarFile(loaded)],
    );
  });
}

export async function notifyBookingRejected(bookingId: string, refundCents: number): Promise<void> {
  await safely("booking_rejected", bookingId, async () => {
    const loaded = await load(bookingId);
    if (!loaded) return;
    await deliver(
      bookingId,
      "booking_rejected",
      loaded.booking.contactEmail,
      bookingRejectedEmail(loaded.booking, loaded.ctx, refundCents),
    );
  });
}

export async function notifyBookingCancelled(
  bookingId: string,
  refund: { refundCents: number; feeCents: number },
): Promise<void> {
  await safely("booking_cancelled", bookingId, async () => {
    const loaded = await load(bookingId);
    if (!loaded) return;
    await Promise.all([
      deliver(
        bookingId,
        "booking_cancelled_client",
        loaded.booking.contactEmail,
        bookingCancelledClientEmail(loaded.booking, loaded.ctx, refund),
      ),
      deliver(
        bookingId,
        "booking_cancelled_admin",
        env.ADMIN_NOTIFICATION_EMAIL,
        bookingCancelledAdminEmail(loaded.booking, loaded.ctx, refund),
      ),
    ]);
  });
}

export async function notifyRefundIssued(bookingId: string, amountCents: number): Promise<void> {
  await safely("refund_issued", bookingId, async () => {
    const loaded = await load(bookingId);
    if (!loaded) return;
    await deliver(
      bookingId,
      "refund_issued",
      loaded.booking.contactEmail,
      refundIssuedEmail(loaded.booking, loaded.ctx, amountCents),
    );
  });
}

/**
 * Rappels de la veille : réservations confirmées pour demain (heure de Montréal).
 * Chaque réservation est « réclamée » (reminder_sent_at) avant l'envoi : deux exécutions
 * simultanées n'envoient jamais deux rappels.
 */
export async function sendDueReminders(now: Date): Promise<{ sent: number; failed: number }> {
  const db = createAdminClient();
  const tomorrow = addDays(todayInZone(now), 1);
  const { data: due, error } = await db
    .from("bookings")
    .select("id")
    .eq("status", "confirmed")
    .eq("scheduled_date", tomorrow)
    .is("reminder_sent_at", null);
  if (error) throw new Error(`Rappels : ${error.message}`);

  let sent = 0;
  let failed = 0;
  for (const { id } of due ?? []) {
    const { data: claimed } = await db
      .from("bookings")
      .update({ reminder_sent_at: now.toISOString() })
      .eq("id", id)
      .eq("status", "confirmed")
      .is("reminder_sent_at", null)
      .select("id")
      .maybeSingle();
    if (!claimed) continue;

    const loaded = await load(id);
    const ok = loaded
      ? await deliver(
          id,
          "booking_reminder",
          loaded.booking.contactEmail,
          bookingReminderEmail(loaded.booking, loaded.ctx),
        )
      : false;
    if (ok) {
      sent++;
    } else {
      failed++;
      // Libère la réservation pour un nouvel essai à la prochaine exécution.
      await db.from("bookings").update({ reminder_sent_at: null }).eq("id", id);
    }
  }
  return { sent, failed };
}
