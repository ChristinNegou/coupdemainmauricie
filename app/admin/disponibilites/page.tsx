import type { Metadata } from "next";
import { Suspense } from "react";

import { Loading, PageTitle } from "@/components/admin/page-title";
import { getAvailabilityAdmin } from "@/lib/data/admin";

import { BlackoutForm, OpeningHoursForm } from "./availability-forms";
import { formatLongDate } from "@/lib/format";

export const metadata: Metadata = { title: "Disponibilités", robots: { index: false } };

export default function AvailabilityPage() {
  return (
    <>
      <PageTitle>Disponibilités</PageTitle>
      <Suspense fallback={<Loading />}>
        <Availability />
      </Suspense>
    </>
  );
}

async function Availability() {
  const { rules, blackouts } = await getAvailabilityAdmin(); // revérifie le rôle admin
  const days = [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
    const r = rules.find((x) => x.weekday === weekday);
    return {
      weekday,
      open: !!r,
      openTime: (r?.open_time ?? "08:00").slice(0, 5),
      closeTime: (r?.close_time ?? "17:00").slice(0, 5),
      maxBookings: r?.max_bookings_per_day ?? 4,
    };
  });

  return (
    <div className="space-y-8">
      <section aria-labelledby="heures" className="rounded-xl border bg-white p-5">
        <h2 id="heures" className="text-ink mb-1 text-xl font-bold">
          Heures d&apos;ouverture et capacité
        </h2>
        <p className="text-muted-foreground mb-4 text-sm">
          Les clients choisissent une heure d&apos;arrivée entre l&apos;ouverture et la fermeture
          (le travail doit finir avant la fermeture). « Réservations max. » limite le nombre de
          rendez-vous par jour.
        </p>
        <OpeningHoursForm initial={days} />
      </section>
      <section aria-labelledby="bloquees" className="rounded-xl border bg-white p-5">
        <h2 id="bloquees" className="text-ink mb-1 text-xl font-bold">
          Dates bloquées
        </h2>
        <p className="text-muted-foreground mb-4 text-sm">
          Jours fériés, vacances, indisponibilités.
        </p>
        <BlackoutForm
          blackouts={blackouts.map((b) => ({
            id: b.id,
            date: b.date,
            label: formatLongDate(b.date),
            reason: b.reason,
          }))}
        />
      </section>
    </div>
  );
}
