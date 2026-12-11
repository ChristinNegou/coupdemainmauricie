import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BookingActions } from "@/components/admin/booking-actions";
import { GenerateInvoiceButton } from "@/components/admin/generate-invoice-button";
import { Loading } from "@/components/admin/page-title";
import { StatusBadge } from "@/components/admin/status-badge";
import { BOOKING_STATUS_LABELS, type BookingStatus } from "@/lib/booking-status";
import { getBookingDetail } from "@/lib/data/admin";
import { env } from "@/lib/env";
import { formatCentsExact, formatHours, formatLongDate, formatTime } from "@/lib/format";

import { previewCancellation } from "./actions";

export const metadata: Metadata = { title: "Réservation", robots: { index: false } };

export default function BookingPage({ params }: PageProps<"/admin/reservations/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <BookingDetail params={params} />
    </Suspense>
  );
}

const PAYMENT_LABELS: Record<string, string> = {
  full: "Paiement",
  deposit: "Dépôt",
  balance: "Solde",
  refund: "Remboursement",
};
const PAYMENT_STATUS: Record<string, string> = {
  pending: "en cours",
  succeeded: "réussi",
  failed: "échoué",
  refunded: "remboursé",
};

const EMAIL_LABELS: Record<string, string> = {
  booking_paid: "paiement reçu",
  booking_paid_client: "paiement reçu (client, facture jointe)",
  booking_paid_admin: "nouvelle demande (admin)",
  booking_confirmed: "confirmation",
  booking_rescheduled: "nouvelle date",
  booking_rejected: "refus",
  booking_cancelled: "annulation",
  booking_cancelled_client: "annulation (client)",
  booking_cancelled_admin: "annulation (admin)",
  refund_issued: "remboursement",
  booking_reminder: "rappel de la veille",
};

function describeAction(action: string, payload: unknown): string {
  const p = (payload ?? {}) as Record<string, unknown>;
  if (action.startsWith("booking.") && typeof p.to === "string" && p.to in BOOKING_STATUS_LABELS) {
    const label = BOOKING_STATUS_LABELS[p.to as BookingStatus];
    return `Statut : ${label}${p.reason ? ` — ${String(p.reason)}` : ""}`;
  }
  if (action === "booking.rescheduled") return "Reprogrammée";
  if (action === "email.sent" || action === "email.failed") {
    const label = EMAIL_LABELS[String(p.template)] ?? String(p.template);
    return action === "email.sent"
      ? `Courriel envoyé : ${label} (${String(p.to ?? "")})`
      : `Échec du courriel : ${label}`;
  }
  if (action === "invoice.failed") return "Échec de la génération de la facture";
  if (action === "payment.refund")
    return `Remboursement de ${formatCentsExact(Number(p.amount_cents ?? 0))} — ${String(p.reason ?? "")}`;
  return action;
}

async function BookingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getBookingDetail(id); // revérifie le rôle admin
  if (!detail) notFound();
  const { booking: b, payments, photoUrls, history, account, summary, invoice } = detail;
  const status = b.status as BookingStatus;
  const cancellation =
    status === "requested" || status === "confirmed" ? await previewCancellation(b.id) : null;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/reservations" className="text-primary text-sm underline">
          Toutes les réservations
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-ink text-4xl font-extrabold [font-stretch:75%] tabular-nums">
            {b.booking_number}
          </h1>
          <StatusBadge status={status} />
        </div>
        <p className="text-muted-foreground mt-1">
          {b.services?.name_fr} · {formatLongDate(b.scheduled_date)} à {formatTime(b.start_time)}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-8">
          <section aria-labelledby="actions" className="rounded-xl border bg-white p-5">
            <h2 id="actions" className="text-ink mb-4 text-xl font-bold">
              Actions
            </h2>
            <BookingActions
              bookingId={b.id}
              status={status}
              date={b.scheduled_date}
              time={b.start_time}
              refundableCents={summary.refundableCents}
              cancellation={cancellation}
              notes={b.admin_notes ?? ""}
            />
          </section>

          <section aria-labelledby="travail" className="rounded-xl border bg-white p-5">
            <h2 id="travail" className="text-ink mb-4 text-xl font-bold">
              Travail demandé
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Item label="Durée réservée">{formatHours(Number(b.estimated_hours))}</Item>
              <Item label="Travailleurs">{b.workers}</Item>
              <Item label={b.services?.requires_two_addresses ? "Départ" : "Adresse"}>
                {b.address_from}, {b.city} {b.postal_code}
              </Item>
              {b.address_to ? <Item label="Arrivée">{b.address_to}</Item> : null}
              <Item label="Accès">{b.access_notes ?? "—"}</Item>
              <Item label="Description">{b.description ?? "—"}</Item>
            </dl>
            {photoUrls.length ? (
              <div className="mt-5">
                <p className="text-muted-foreground mb-2 text-sm">Photos du client</p>
                <ul className="flex flex-wrap gap-3">
                  {photoUrls.map((url, i) => (
                    <li key={url}>
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire */}
                        <img
                          src={url}
                          alt={`Photo ${i + 1} du client`}
                          className="size-28 rounded-lg border object-cover"
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section aria-labelledby="historique" className="rounded-xl border bg-white p-5">
            <h2 id="historique" className="text-ink mb-4 text-xl font-bold">
              Historique
            </h2>
            <ol className="space-y-2 text-sm">
              {history.map((h) => (
                <li key={h.id} className="flex gap-3">
                  <time className="text-muted-foreground w-40 shrink-0 tabular-nums">
                    {new Date(h.created_at).toLocaleString("fr-CA", {
                      timeZone: "America/Toronto",
                    })}
                  </time>
                  <span>
                    {describeAction(h.action, h.payload)}
                    {h.actor_id ? "" : " (automatique)"}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="client" className="rounded-xl border bg-white p-5">
            <h2 id="client" className="text-ink mb-3 text-xl font-bold">
              Client
            </h2>
            <p className="text-ink font-semibold">{b.contact_name}</p>
            <p>
              <a href={`mailto:${b.contact_email}`} className="text-primary underline">
                {b.contact_email}
              </a>
            </p>
            <p>
              <a
                href={`tel:${b.contact_phone.replace(/[^0-9+]/g, "")}`}
                className="text-primary underline"
              >
                {b.contact_phone}
              </a>
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              {account ? "Client avec compte" : "Réservation sans compte"} ·{" "}
              <Link
                href={`/admin/clients?q=${encodeURIComponent(b.contact_email)}`}
                className="underline"
              >
                historique
              </Link>
            </p>
          </section>

          <section aria-labelledby="paiements" className="rounded-xl border bg-white p-5">
            <h2 id="paiements" className="text-ink mb-3 text-xl font-bold">
              Paiements
            </h2>
            <dl className="space-y-1 text-sm tabular-nums">
              <Row label="Prix fixe">{formatCentsExact(b.price_cents)}</Row>
              <Row label="Reçu">{formatCentsExact(summary.paidCents)}</Row>
              <Row label="Remboursé">{formatCentsExact(summary.refundedCents)}</Row>
              <Row label="Frais d'annulation tardive">
                {formatCentsExact(b.late_cancel_fee_cents)}
              </Row>
            </dl>
            <ul className="mt-4 space-y-1 border-t pt-3 text-sm">
              {payments.map((p) => (
                <li key={p.id} className="flex justify-between gap-2">
                  <span>
                    {PAYMENT_LABELS[p.kind] ?? p.kind} — {PAYMENT_STATUS[p.status] ?? p.status}
                  </span>
                  <span className="tabular-nums">
                    {p.kind === "refund" ? "−" : ""}
                    {formatCentsExact(p.amount_cents)}
                  </span>
                </li>
              ))}
            </ul>
            {summary.paymentIntentId ? (
              <a
                href={`https://dashboard.stripe.com/${env.STRIPE_SECRET_KEY.startsWith("sk_live_") ? "" : "test/"}payments/${summary.paymentIntentId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary mt-3 inline-block text-sm underline"
              >
                Voir dans Stripe
              </a>
            ) : null}
            <div className="mt-4 border-t pt-3 text-sm">
              {invoice?.pdf_path ? (
                <a href={`/factures/${b.id}`} className="text-primary font-medium underline">
                  Télécharger la facture {invoice.invoice_number}
                </a>
              ) : summary.paidCents > 0 ? (
                <GenerateInvoiceButton bookingId={b.id} />
              ) : (
                <p className="text-muted-foreground">Facture émise au paiement.</p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-ink whitespace-pre-line">{children}</dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-ink font-medium">{children}</dd>
    </div>
  );
}
