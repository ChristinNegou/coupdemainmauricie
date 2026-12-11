import "server-only";

import { buildInvoiceBreakdown } from "@/lib/invoices/build";
import { renderInvoicePdf } from "@/lib/invoices/pdf";
import { formatLongDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "invoices";

export type IssuedInvoice = {
  id: string;
  invoiceNumber: string;
  pdf: Buffer;
  /** true seulement pour l'appel qui a créé la facture (sert à n'envoyer le courriel qu'une fois). */
  created: boolean;
};

export function formatBookingAddress(b: {
  address_from: string;
  address_to: string | null;
  city: string;
  postal_code: string;
}): string {
  const place = `${b.city} ${b.postal_code}`;
  return b.address_to
    ? `${b.address_from} → ${b.address_to}, ${place}`
    : `${b.address_from}, ${place}`;
}

/**
 * Émet la facture d'une réservation payée en entier (idempotent).
 * Numéro séquentiel attribué par la base (F-AAAA-NNNN). PDF stocké dans le bucket privé
 * `invoices`, sous `{booking_id}/{numéro}.pdf`.
 */
export async function issueInvoice(bookingId: string): Promise<IssuedInvoice> {
  const db = createAdminClient();

  const { data: booking, error } = await db
    .from("bookings")
    .select("*, services(slug, name_fr)")
    .eq("id", bookingId)
    .single();
  if (error || !booking) throw new Error(`Facture : réservation introuvable (${error?.message})`);

  const breakdown = buildInvoiceBreakdown(booking);

  let { data: invoice } = await db
    .from("invoices")
    .select("id, invoice_number, pdf_path, issued_at")
    .eq("booking_id", bookingId)
    .maybeSingle();

  let created = false;
  if (!invoice) {
    const { data: inserted, error: insertError } = await db
      .from("invoices")
      .insert({
        booking_id: bookingId,
        invoice_number: "", // remplacé par le déclencheur assign_invoice_number
        billable_minutes: breakdown.billableMinutes,
        hourly_rate_cents: breakdown.hourlyRateCents,
        subtotal_cents: breakdown.subtotalCents,
        travel_fee_cents: breakdown.travelFeeCents,
        gst_cents: breakdown.gstCents,
        qst_cents: breakdown.qstCents,
        total_cents: breakdown.totalCents,
        // Payé en entier à la réservation : rien à percevoir ensuite.
        deposit_applied_cents: breakdown.totalCents,
        balance_cents: 0,
      })
      .select("id, invoice_number, pdf_path, issued_at")
      .single();

    if (insertError) {
      // 23505 : facture créée en parallèle (webhook et page de confirmation)
      if (insertError.code !== "23505") throw new Error(`Facture : ${insertError.message}`);
      ({ data: invoice } = await db
        .from("invoices")
        .select("id, invoice_number, pdf_path, issued_at")
        .eq("booking_id", bookingId)
        .single());
    } else {
      invoice = inserted;
      created = true;
    }
  }
  if (!invoice) throw new Error("Facture : création impossible");

  if (invoice.pdf_path) {
    const { data: file } = await db.storage.from(BUCKET).download(invoice.pdf_path);
    if (file) {
      return {
        id: invoice.id,
        invoiceNumber: invoice.invoice_number,
        pdf: Buffer.from(await file.arrayBuffer()),
        created,
      };
    }
  }

  const { data: settings } = await db
    .from("settings")
    .select("business_name, gst_number, qst_number, rbq_license_number")
    .single();

  const service = booking.services as { slug: string; name_fr: string } | null;
  const issuedAt = new Date(invoice.issued_at);

  const pdf = await renderInvoicePdf({
    invoiceNumber: invoice.invoice_number,
    issuedAt,
    bookingNumber: booking.booking_number,
    business: {
      name: settings?.business_name ?? "Coup de Main Mauricie",
      gstNumber: settings?.gst_number ?? null,
      qstNumber: settings?.qst_number ?? null,
      rbqNumber: service?.slug === "plomberie" ? (settings?.rbq_license_number ?? null) : null,
    },
    client: {
      name: booking.contact_name,
      email: booking.contact_email,
      phone: booking.contact_phone,
    },
    serviceName: service?.name_fr ?? breakdown.snapshot.serviceName,
    scheduledDateLabel: formatLongDate(booking.scheduled_date),
    startTime: booking.start_time,
    workers: booking.workers,
    estimatedHours: Number(booking.estimated_hours),
    address: formatBookingAddress(booking),
    billableMinutes: breakdown.billableMinutes,
    hourlyRateCents: breakdown.hourlyRateCents,
    laborCents: breakdown.laborCents,
    travelFeeCents: breakdown.travelFeeCents,
    subtotalCents: breakdown.subtotalCents,
    taxesEnabled: breakdown.snapshot.taxesEnabled,
    gstRate: breakdown.snapshot.gstRate,
    qstRate: breakdown.snapshot.qstRate,
    gstCents: breakdown.gstCents,
    qstCents: breakdown.qstCents,
    totalCents: breakdown.totalCents,
    paidCents: breakdown.totalCents,
    paidAt: issuedAt,
  });

  const path = `${bookingId}/${invoice.invoice_number}.pdf`;
  const { error: uploadError } = await db.storage
    .from(BUCKET)
    .upload(path, pdf, { contentType: "application/pdf", upsert: true });
  if (uploadError) throw new Error(`Facture : envoi du PDF impossible (${uploadError.message})`);

  await db.from("invoices").update({ pdf_path: path }).eq("id", invoice.id);
  await db
    .from("payments")
    .update({ invoice_id: invoice.id })
    .eq("booking_id", bookingId)
    .is("invoice_id", null);

  return { id: invoice.id, invoiceNumber: invoice.invoice_number, pdf, created };
}

/** URL signée (5 min) pour télécharger la facture d'une réservation. */
export async function getInvoiceDownloadUrl(bookingId: string): Promise<string | null> {
  const db = createAdminClient();
  const { data: invoice } = await db
    .from("invoices")
    .select("invoice_number, pdf_path")
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (!invoice?.pdf_path) return null;
  const { data } = await db.storage
    .from(BUCKET)
    .createSignedUrl(invoice.pdf_path, 300, { download: `facture-${invoice.invoice_number}.pdf` });
  return data?.signedUrl ?? null;
}
