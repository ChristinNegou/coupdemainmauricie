import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { BookingViewCard } from "@/components/booking/booking-view";
import { CancelPanel } from "@/components/booking/cancel-panel";
import { verifyBookingToken } from "@/lib/booking-links";
import { previewClientCancellation } from "@/lib/client-cancellation";
import { getBookingForLink } from "@/lib/data/client";
import { siteConfig } from "@/lib/site-config";

import { cancelLinkedBooking } from "./actions";

export const metadata: Metadata = {
  title: "Gérer ma réservation",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // le jeton est dans l'URL
};

export default function ManageBookingPage({ params, searchParams }: PageProps<"/suivi/[id]">) {
  return (
    <>
      <h1 className="text-ink text-4xl leading-none font-extrabold [font-stretch:70%]">
        Gérer ma réservation
      </h1>
      <Suspense fallback={<p className="text-muted-foreground mt-6">Chargement…</p>}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Detail({
  params,
  searchParams,
}: {
  params: PageProps<"/suivi/[id]">["params"];
  searchParams: PageProps<"/suivi/[id]">["searchParams"];
}) {
  await connection();
  const { id } = await params;
  const t = (await searchParams).t;
  const token = typeof t === "string" ? t : "";
  const booking = verifyBookingToken(id, token) ? await getBookingForLink(id) : null;

  if (!booking) {
    return (
      <div className="bg-surface mt-8 rounded-xl p-6">
        <p className="text-ink font-semibold">Ce lien n&apos;est pas valide.</p>
        <p className="text-muted-foreground mt-2">
          Utilisez le lien « Gérer ma réservation » du courriel reçu, ou appelez-nous au{" "}
          <a href={siteConfig.phoneHref} className="text-primary underline">
            {siteConfig.phone}
          </a>
          .
        </p>
      </div>
    );
  }

  const preview = await previewClientCancellation(id);
  const showCancel = ["requested", "confirmed"].includes(booking.status);
  return (
    <div className="mt-8 space-y-8">
      <BookingViewCard
        booking={booking}
        invoiceHref={`/suivi/${booking.id}/facture?t=${encodeURIComponent(token)}`}
      />
      <CancelPanel
        preview={preview}
        cancellable={showCancel}
        cancelAction={cancelLinkedBooking.bind(null, booking.id, token)}
      />
    </div>
  );
}
