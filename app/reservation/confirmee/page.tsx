import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { manageBookingUrl } from "@/lib/booking-links";
import { formatCentsExact, formatLongDate, formatTime } from "@/lib/format";
import { fulfillBookingCheckout } from "@/lib/payments/checkout";
import { siteConfig } from "@/lib/site-config";
import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

import { ClearSavedBooking } from "./clear-saved-booking";

export const metadata: Metadata = {
  title: "Réservation reçue",
  robots: { index: false },
};

export default function ConfirmationPage({ searchParams }: PageProps<"/reservation/confirmee">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Vérification du paiement…</p>}>
      <Confirmation searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Accessible sans compte : l'identifiant de session Stripe (long, impossible à deviner,
 * transmis seulement au payeur) sert de preuve. On ne croit jamais l'URL : la session est
 * revérifiée auprès de Stripe. On n'affiche aucune adresse ni coordonnée.
 */
async function Confirmation({
  searchParams,
}: {
  searchParams: PageProps<"/reservation/confirmee">["searchParams"];
}) {
  const sessionId = (await searchParams).session_id;
  // Le SDK Stripe et le client Supabase lisent l'heure (Date.now) : jamais pendant un prérendu.
  await io();

  const session =
    typeof sessionId === "string" && /^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)
      ? await stripe.checkout.sessions.retrieve(sessionId).catch(() => null)
      : null;
  const bookingId = session?.metadata?.booking_id;

  const db = createAdminClient();
  const { data: booking } = bookingId
    ? await db
        .from("bookings")
        .select(
          "id, booking_number, scheduled_date, start_time, price_cents, contact_email, services(name_fr)",
        )
        .eq("id", bookingId)
        .maybeSingle()
    : { data: null };

  if (!session || !booking || session.payment_status !== "paid") {
    return (
      <div>
        <h1 className="text-ink text-4xl font-extrabold">Paiement non confirmé</h1>
        <p className="text-muted-foreground mt-4 text-lg">
          Nous n&apos;avons pas pu confirmer votre paiement. Si vous avez été débité, appelez-nous
          au{" "}
          <a href={siteConfig.phoneHref} className="text-primary underline">
            {siteConfig.phone}
          </a>
          .
        </p>
        <Link
          href="/reserver"
          className={cn(buttonVariants(), "mt-8 h-12 px-6 text-base font-semibold")}
        >
          Retour à la réservation
        </Link>
      </div>
    );
  }

  // Idempotent : si le webhook n'est pas encore arrivé, on enregistre le paiement ici.
  // Le paiement est confirmé par Stripe : un incident d'enregistrement ne doit jamais
  // empêcher l'affichage de la confirmation. Le webhook (relancé par Stripe) prendra le relais.
  try {
    await fulfillBookingCheckout(session);
  } catch (error) {
    console.error("[confirmation] enregistrement du paiement", session.id, error);
  }

  return (
    <div>
      <ClearSavedBooking />
      <CircleCheck aria-hidden="true" className="text-primary size-12" />
      <h1 className="text-ink mt-4 text-5xl leading-none font-extrabold [font-stretch:70%]">
        Demande reçue
      </h1>
      <p className="text-muted-foreground mt-4 text-lg">
        Merci ! Votre paiement est reçu. Nous allons examiner votre demande et vous confirmer le
        rendez-vous par courriel à {booking.contact_email}. Si nous ne pouvons pas vous servir, vous
        êtes remboursé en entier.
      </p>
      <dl className="mt-8 grid gap-4 rounded-xl border p-6 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground text-sm">Numéro de réservation</dt>
          <dd className="text-ink text-2xl font-extrabold [font-stretch:75%] tabular-nums">
            {booking.booking_number}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Service</dt>
          <dd className="text-ink font-medium">{booking.services?.name_fr}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Date et heure d&apos;arrivée</dt>
          <dd className="text-ink font-medium">
            {formatLongDate(booking.scheduled_date)}, {formatTime(booking.start_time)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Montant payé</dt>
          <dd className="text-ink font-medium">{formatCentsExact(booking.price_cents)}</dd>
        </div>
      </dl>
      <p className="text-muted-foreground mt-6 text-sm">
        Gardez votre numéro de réservation. Pour toute question, appelez-nous au{" "}
        <a href={siteConfig.phoneHref} className="text-primary underline">
          {siteConfig.phone}
        </a>
        .
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <a
          href={manageBookingUrl(booking.id)}
          className={cn(buttonVariants(), "h-12 px-6 text-base font-semibold")}
        >
          Gérer ma réservation
        </a>
        <Link
          href="/"
          className={cn(buttonVariants({ variant: "outline" }), "h-12 px-6 text-base")}
        >
          Retour à l&apos;accueil
        </Link>
      </div>
      <p className="text-muted-foreground mt-3 text-sm">
        Le lien « Gérer ma réservation » est aussi dans le courriel de confirmation.
      </p>
    </div>
  );
}
