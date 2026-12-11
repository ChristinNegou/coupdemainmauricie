import { StatusBadge } from "@/components/admin/status-badge";
import type { BookingView } from "@/lib/data/client";
import { formatCentsExact, formatHours, formatLongDate, formatTime } from "@/lib/format";

const STATUS_HELP: Partial<Record<BookingView["status"], string>> = {
  requested:
    "Paiement reçu. Nous vérifions la disponibilité de l'équipe et vous écrirons dès que c'est confirmé.",
  confirmed: "C'est confirmé : l'équipe se présentera à l'heure prévue.",
  in_progress: "L'équipe est sur place.",
  paid: "Travail terminé. Merci de votre confiance !",
  completed: "Travail terminé. Merci de votre confiance !",
  cancelled: "Cette réservation est annulée.",
  rejected: "Nous n'avons pas pu accepter cette demande. Le paiement a été remboursé.",
};

/** Fiche d'une réservation pour le client (compte ou lien de suivi). */
export function BookingViewCard({
  booking,
  invoiceHref,
}: {
  booking: BookingView;
  invoiceHref: string;
}) {
  const help = STATUS_HELP[booking.status];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge status={booking.status} />
        <span className="text-muted-foreground text-sm">Réservation {booking.number}</span>
      </div>
      {help ? <p className="text-ink max-w-prose">{help}</p> : null}

      <dl className="grid gap-4 rounded-xl border p-5 sm:grid-cols-2">
        <Item label="Service">{booking.serviceName}</Item>
        <Item label="Date">
          {formatLongDate(booking.scheduledDate)}, {formatTime(booking.startTime)}
        </Item>
        <Item label="Durée et équipe">
          {formatHours(booking.estimatedHours)},{" "}
          {booking.workers > 1 ? `${booking.workers} travailleurs` : "1 travailleur"}
        </Item>
        <Item label="Adresse">{booking.address}</Item>
        {booking.description ? (
          <div className="sm:col-span-2">
            <Item label="Description">{booking.description}</Item>
          </div>
        ) : null}
      </dl>

      <section aria-labelledby="paiement" className="rounded-xl border p-5">
        <h2 id="paiement" className="text-ink text-lg font-bold">
          Paiement
        </h2>
        <dl className="mt-3 space-y-1 text-sm tabular-nums">
          <Row label="Prix fixe">{formatCentsExact(booking.priceCents)}</Row>
          <Row label="Payé">{formatCentsExact(booking.paidCents)}</Row>
          {booking.refundedCents > 0 ? (
            <Row label="Remboursé">{formatCentsExact(booking.refundedCents)}</Row>
          ) : null}
        </dl>
        {booking.invoiceNumber ? (
          <a
            href={invoiceHref}
            className="text-primary mt-4 inline-block font-semibold underline underline-offset-4"
          >
            Télécharger la facture {booking.invoiceNumber} (PDF)
          </a>
        ) : null}
      </section>
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-ink font-medium">{children}</dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-ink font-medium">{children}</dd>
    </div>
  );
}
