import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BookingTable } from "@/components/admin/booking-table";
import { Loading, PageTitle } from "@/components/admin/page-title";
import { buttonVariants } from "@/components/ui/button";
import { BOOKING_STATUS_LABELS } from "@/lib/booking-status";
import { getServicesAdmin, listBookings } from "@/lib/data/admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Réservations", robots: { index: false } };

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default function ReservationsPage({ searchParams }: PageProps<"/admin/reservations">) {
  return (
    <>
      <PageTitle>Réservations</PageTitle>
      <Suspense fallback={<Loading />}>
        <Reservations searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const fieldClass =
  "border-input h-10 rounded-lg border bg-white px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

async function Reservations({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const filters = {
    status: one(sp.statut),
    service: one(sp.service),
    from: one(sp.du),
    to: one(sp.au),
    q: one(sp.q),
    page: Number(one(sp.page)) || 1,
  };
  const [result, services] = await Promise.all([listBookings(filters), getServicesAdmin()]);

  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({
      statut: filters.status,
      service: filters.service,
      du: filters.from,
      au: filters.to,
      q: filters.q,
    })) {
      if (v) params.set(k, v);
    }
    params.set("page", String(page));
    return `/admin/reservations?${params}`;
  };

  return (
    <div className="space-y-5">
      <form
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4"
        role="search"
      >
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Recherche</span>
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Nom, courriel, n°…"
            className={cn(fieldClass, "w-56")}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Statut</span>
          <select name="statut" defaultValue={filters.status ?? ""} className={fieldClass}>
            <option value="">Tous (sauf expirées)</option>
            {Object.entries(BOOKING_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Service</span>
          <select name="service" defaultValue={filters.service ?? ""} className={fieldClass}>
            <option value="">Tous</option>
            {services.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name_fr}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Du</span>
          <input type="date" name="du" defaultValue={filters.from} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Au</span>
          <input type="date" name="au" defaultValue={filters.to} className={fieldClass} />
        </label>
        <button type="submit" className={cn(buttonVariants(), "h-10 px-4")}>
          Filtrer
        </button>
        <Link
          href="/admin/reservations"
          className={cn(buttonVariants({ variant: "ghost" }), "h-10 px-3")}
        >
          Effacer
        </Link>
      </form>

      <p className="text-muted-foreground text-sm" aria-live="polite">
        {result.total} réservation{result.total > 1 ? "s" : ""}
      </p>
      <BookingTable rows={result.rows} empty="Aucune réservation ne correspond à ces filtres." />

      {result.pages > 1 ? (
        <nav aria-label="Pagination" className="flex items-center gap-3 text-sm">
          {result.page > 1 ? (
            <Link href={pageHref(result.page - 1)} className="text-primary underline">
              Page précédente
            </Link>
          ) : null}
          <span>
            Page {result.page} sur {result.pages}
          </span>
          {result.page < result.pages ? (
            <Link href={pageHref(result.page + 1)} className="text-primary underline">
              Page suivante
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
