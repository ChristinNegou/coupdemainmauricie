import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BookingTable } from "@/components/admin/booking-table";
import { Loading, PageTitle } from "@/components/admin/page-title";
import { getDashboard } from "@/lib/data/admin";
import { formatCentsExact } from "@/lib/format";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false },
};

export default function AdminPage() {
  return (
    <>
      <PageTitle>Tableau de bord</PageTitle>
      <Suspense fallback={<Loading />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

const ALERT_LABELS: Record<string, string> = {
  "booking.paid_after_expiry": "Paiement reçu après expiration : à rembourser",
  "stripe.webhook_error": "Erreur de traitement d'un événement Stripe",
  "payment.checkout_error": "Échec de création d'une page de paiement",
};

async function Dashboard() {
  // getDashboard() revérifie le rôle admin (MANUEL §7.4).
  const d = await getDashboard();
  const month = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "UTC" }).format(
    new Date(`${d.today}T12:00:00Z`),
  );

  return (
    <div className="space-y-10">
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Aujourd'hui" value={String(d.todayBookings.length)} hint="rendez-vous" />
        <Stat label="7 prochains jours" value={String(d.weekBookings.length)} hint="rendez-vous" />
        <Stat
          label="Demandes à traiter"
          value={String(d.pending.length)}
          hint="à confirmer ou refuser"
          highlight={d.pending.length > 0}
        />
        <Stat
          label={`Revenus nets — ${month}`}
          value={formatCentsExact(d.revenue.netCents)}
          hint={`${formatCentsExact(d.revenue.receivedCents)} reçus, ${formatCentsExact(d.revenue.refundedCents)} remboursés`}
        />
      </dl>

      {d.alerts.length ? (
        <section
          aria-labelledby="alertes"
          className="rounded-xl border border-red-200 bg-red-50 p-5"
        >
          <h2 id="alertes" className="text-lg font-bold text-red-900">
            À vérifier
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-red-900">
            {d.alerts.map((a) => (
              <li key={a.id}>
                {new Date(a.created_at).toLocaleString("fr-CA", { timeZone: "America/Toronto" })} —{" "}
                {ALERT_LABELS[a.action] ?? a.action}
                {a.entity_id ? (
                  <>
                    {" "}
                    (
                    <Link href={`/admin/reservations/${a.entity_id}`} className="underline">
                      voir la réservation
                    </Link>
                    )
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="demandes">
        <h2 id="demandes" className="text-ink mb-3 text-2xl font-extrabold">
          Demandes à traiter
        </h2>
        <BookingTable rows={d.pending} empty="Aucune demande en attente." />
      </section>

      <section aria-labelledby="semaine">
        <h2 id="semaine" className="text-ink mb-3 text-2xl font-extrabold">
          7 prochains jours
        </h2>
        <BookingTable rows={d.weekBookings} empty="Aucun rendez-vous cette semaine." />
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  highlight = false,
}: {
  label: string;
  value: string;
  hint: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={
        highlight
          ? "rounded-xl border-2 border-amber-400 bg-white p-4"
          : "rounded-xl border bg-white p-4"
      }
    >
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-ink mt-1 text-3xl font-extrabold [font-stretch:75%] tabular-nums">
        {value}
      </dd>
      <dd className="text-muted-foreground text-xs">{hint}</dd>
    </div>
  );
}
