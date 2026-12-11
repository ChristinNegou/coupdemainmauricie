import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BookingViewCard } from "@/components/booking/booking-view";
import { CancelPanel } from "@/components/booking/cancel-panel";
import { previewClientCancellation } from "@/lib/client-cancellation";
import { getMyBooking } from "@/lib/data/client";

import { cancelMyBooking } from "../../actions";

export const metadata: Metadata = {
  title: "Ma réservation",
  robots: { index: false },
};

export default function MyBookingPage({ params }: PageProps<"/compte/reservations/[id]">) {
  return (
    <>
      <Link href="/compte" className="text-primary text-sm font-medium underline">
        ← Mon compte
      </Link>
      <h1 className="text-ink mt-4 text-4xl leading-none font-extrabold [font-stretch:70%]">
        Ma réservation
      </h1>
      <Suspense fallback={<p className="text-muted-foreground mt-6">Chargement…</p>}>
        <Detail params={params} />
      </Suspense>
    </>
  );
}

async function Detail({ params }: { params: PageProps<"/compte/reservations/[id]">["params"] }) {
  const { id } = await params;
  const booking = await getMyBooking(id); // RLS : seulement ses propres réservations
  if (!booking) notFound();
  const preview = await previewClientCancellation(id);
  const showCancel = ["requested", "confirmed"].includes(booking.status);

  return (
    <div className="mt-8 space-y-8">
      <BookingViewCard booking={booking} invoiceHref={`/factures/${booking.id}`} />
      <CancelPanel
        preview={preview}
        cancellable={showCancel}
        cancelAction={cancelMyBooking.bind(null, booking.id)}
      />
    </div>
  );
}
