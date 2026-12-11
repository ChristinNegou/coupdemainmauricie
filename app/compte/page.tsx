import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { signOut } from "@/app/(auth)/actions";
import { FormAlert } from "@/components/forms/form-field";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/admin/status-badge";
import { requireUser } from "@/lib/auth";
import { listMyBookings, type MyBookingRow } from "@/lib/data/client";
import { formatCentsExact, formatLongDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

import { DeleteAccountForm, ProfileForm } from "./account-forms";

export const metadata: Metadata = {
  title: "Mon compte",
  robots: { index: false },
};

export default function ComptePage({ searchParams }: PageProps<"/compte">) {
  return (
    <>
      <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%]">
        Mon compte
      </h1>
      <Suspense
        fallback={<p className="text-muted-foreground mt-6">Chargement de votre compte…</p>}
      >
        <AccountOverview searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AccountOverview({
  searchParams,
}: {
  searchParams: PageProps<"/compte">["searchParams"];
}) {
  // Vérification serveur (en plus du proxy).
  const user = await requireUser();
  const passwordChanged = (await searchParams)["mot-de-passe"] === "modifie";
  const { upcoming, past } = await listMyBookings();

  return (
    <div className="mt-8 space-y-10">
      {passwordChanged ? (
        <FormAlert tone="success">Votre mot de passe a été modifié.</FormAlert>
      ) : null}

      <section aria-labelledby="reservations">
        <h2 id="reservations" className="text-ink text-2xl font-extrabold">
          Mes réservations
        </h2>
        {upcoming.length === 0 && past.length === 0 ? (
          <div className="bg-surface mt-4 rounded-xl p-6">
            <p className="text-ink">Vous n&apos;avez aucune réservation pour le moment.</p>
            <Link
              href="/reserver"
              className={cn(buttonVariants(), "mt-4 h-11 px-5 text-base font-semibold")}
            >
              Réserver un service
            </Link>
          </div>
        ) : (
          <>
            <h3 className="text-ink mt-6 text-lg font-bold">À venir</h3>
            {upcoming.length ? (
              <BookingList rows={upcoming} />
            ) : (
              <p className="text-muted-foreground mt-2">
                Aucune réservation à venir.{" "}
                <Link href="/reserver" className="text-primary font-medium underline">
                  Réserver un service
                </Link>
              </p>
            )}
            {past.length ? (
              <>
                <h3 className="text-ink mt-8 text-lg font-bold">Passées et annulées</h3>
                <BookingList rows={past} />
              </>
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby="profil" className="rounded-xl border p-6">
        <h2 id="profil" className="text-ink text-2xl font-extrabold">
          Profil
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Courriel : <span className="text-ink font-medium break-all">{user.email ?? "—"}</span>
        </p>
        <ProfileForm defaults={{ fullName: user.full_name ?? "", phone: user.phone ?? "" }} />
      </section>

      <section aria-labelledby="suppression" className="rounded-xl border p-6">
        <h2 id="suppression" className="text-ink text-2xl font-extrabold">
          Supprimer mon compte
        </h2>
        <p className="text-muted-foreground mt-2 max-w-prose">
          Vos renseignements personnels (nom, téléphone, adresses, photos) sont effacés et vous ne
          pourrez plus vous connecter. Les factures sont conservées le temps exigé par les lois
          fiscales, sans lien avec votre compte. Une réservation en cours doit d&apos;abord être
          annulée.
        </p>
        <div className="mt-4">
          <DeleteAccountForm />
        </div>
      </section>

      <div className="flex flex-wrap gap-3 border-t pt-6">
        {user.role === "admin" ? (
          <Link href="/admin" className={cn(buttonVariants({ variant: "outline" }), "h-11 px-5")}>
            Administration
          </Link>
        ) : null}
        <form action={signOut}>
          <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "h-11 px-5")}>
            Se déconnecter
          </button>
        </form>
      </div>
    </div>
  );
}

function BookingList({ rows }: { rows: MyBookingRow[] }) {
  return (
    <ul className="mt-3 divide-y rounded-xl border">
      {rows.map((r) => (
        <li key={r.id}>
          <Link
            href={`/compte/reservations/${r.id}`}
            className="hover:bg-surface focus-visible:ring-ring flex flex-wrap items-center gap-x-4 gap-y-1 p-4 outline-none focus-visible:ring-2"
          >
            <span className="min-w-0 flex-1">
              <span className="text-ink block font-semibold">{r.serviceName}</span>
              <span className="text-muted-foreground block text-sm">
                {formatLongDate(r.scheduledDate)}, {formatTime(r.startTime)} (n° {r.number})
              </span>
            </span>
            <span className="text-ink text-sm font-medium tabular-nums">
              {formatCentsExact(r.priceCents)}
            </span>
            <StatusBadge status={r.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
