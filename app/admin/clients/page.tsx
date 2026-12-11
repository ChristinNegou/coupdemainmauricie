import type { Metadata } from "next";
import { Suspense } from "react";

import { BookingTable } from "@/components/admin/booking-table";
import { Loading, PageTitle } from "@/components/admin/page-title";
import { buttonVariants } from "@/components/ui/button";
import { getClientBookings, listClients } from "@/lib/data/admin";
import { formatCentsExact, formatLongDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Clients", robots: { index: false } };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default function ClientsPage({ searchParams }: PageProps<"/admin/clients">) {
  return (
    <>
      <PageTitle>Clients</PageTitle>
      <Suspense fallback={<Loading />}>
        <Clients searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Clients({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = one((await searchParams).q);
  const clients = await listClients(q); // revérifie le rôle admin
  const single = clients.length === 1 ? clients[0] : null;
  const history = single ? await getClientBookings(single.email) : null;

  return (
    <div className="space-y-5">
      <form
        method="get"
        role="search"
        className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4"
      >
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Recherche</span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Nom, courriel ou téléphone"
            className="border-input h-10 w-72 rounded-lg border bg-white px-3 text-sm"
          />
        </label>
        <button type="submit" className={cn(buttonVariants(), "h-10 px-4")}>
          Rechercher
        </button>
      </form>

      <p className="text-muted-foreground text-sm">
        {clients.length} client{clients.length > 1 ? "s" : ""}. Regroupés par adresse courriel (avec
        ou sans compte).
      </p>

      {clients.length ? (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Client
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Téléphone
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Compte
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Réservations
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Total dépensé
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Dernière date
                </th>
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.email} className="border-t">
                  <td className="px-3 py-2">
                    <a
                      href={`/admin/clients?q=${encodeURIComponent(c.email)}`}
                      className="text-primary font-medium hover:underline"
                    >
                      {c.name}
                    </a>
                    <span className="text-muted-foreground block">{c.email}</span>
                  </td>
                  <td className="px-3 py-2">{c.phone}</td>
                  <td className="px-3 py-2">{c.hasAccount ? "Oui" : "Non"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.bookings}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatCentsExact(c.spentCents)}
                  </td>
                  <td className="px-3 py-2">{formatLongDate(c.lastDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-muted-foreground">Aucun client trouvé.</p>
      )}

      {history ? (
        <section aria-labelledby="historique">
          <h2 id="historique" className="text-ink mb-3 text-2xl font-extrabold">
            Historique de {single?.name}
          </h2>
          <BookingTable rows={history} />
        </section>
      ) : null}
    </div>
  );
}
