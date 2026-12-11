import "server-only";

import { todayInZone } from "@/lib/availability";
import { requireUser } from "@/lib/auth";
import type { BookingStatus } from "@/lib/booking-status";
import { formatBookingAddress } from "@/lib/invoices/issue";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";

/** Réservation telle que montrée au client (compte ou lien de suivi). */
export type BookingView = {
  id: string;
  number: string;
  status: BookingStatus;
  serviceName: string;
  scheduledDate: string;
  startTime: string;
  estimatedHours: number;
  workers: number;
  address: string;
  priceCents: number;
  lateCancelFeeCents: number;
  description: string | null;
  invoiceNumber: string | null;
  paidCents: number;
  refundedCents: number;
};

type Db = ReturnType<typeof createAdminClient>;

async function readView(db: Db, bookingId: string): Promise<BookingView | null> {
  if (!/^[0-9a-f-]{36}$/.test(bookingId)) return null;
  const { data: b } = await db
    .from("bookings")
    .select("*, services(name_fr), invoices(invoice_number, pdf_path)")
    .eq("id", bookingId)
    .maybeSingle();
  if (!b) return null;
  const { data: payments } = await db
    .from("payments")
    .select("kind, status, amount_cents")
    .eq("booking_id", bookingId);
  const sum = (kind: "full" | "refund") =>
    (payments ?? [])
      .filter((p) => p.kind === kind && p.status === "succeeded")
      .reduce((total, p) => total + p.amount_cents, 0);
  const invoice = (Array.isArray(b.invoices) ? b.invoices[0] : b.invoices) as {
    invoice_number: string;
    pdf_path: string | null;
  } | null;
  return {
    id: b.id,
    number: b.booking_number,
    status: b.status as BookingStatus,
    serviceName: (b.services as { name_fr: string } | null)?.name_fr ?? "Service",
    scheduledDate: b.scheduled_date,
    startTime: b.start_time,
    estimatedHours: Number(b.estimated_hours),
    workers: b.workers,
    address: formatBookingAddress(b),
    priceCents: b.price_cents,
    lateCancelFeeCents: b.late_cancel_fee_cents,
    description: b.description,
    invoiceNumber: invoice?.pdf_path ? invoice.invoice_number : null,
    paidCents: sum("full"),
    refundedCents: sum("refund"),
  };
}

/** Réservation du client connecté (RLS : uniquement les siennes). */
export async function getMyBooking(bookingId: string): Promise<BookingView | null> {
  await requireUser();
  const db = (await createServerSupabase()) as unknown as Db;
  return readView(db, bookingId);
}

/** Réservation lue après vérification du jeton du lien de suivi (appelant responsable). */
export async function getBookingForLink(bookingId: string): Promise<BookingView | null> {
  return readView(createAdminClient(), bookingId);
}

export type MyBookingRow = {
  id: string;
  number: string;
  status: BookingStatus;
  serviceName: string;
  scheduledDate: string;
  startTime: string;
  priceCents: number;
};

const ACTIVE: BookingStatus[] = ["requested", "confirmed", "in_progress"];

/** Réservations du client : à venir (actives) et passées. Les réservations non payées sont masquées. */
export async function listMyBookings(): Promise<{
  upcoming: MyBookingRow[];
  past: MyBookingRow[];
}> {
  const user = await requireUser();
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("bookings")
    .select(
      "id, booking_number, status, scheduled_date, start_time, price_cents, services(name_fr)",
    )
    .eq("client_id", user.id)
    .neq("status", "pending_payment")
    .neq("status", "expired")
    .order("scheduled_date", { ascending: false })
    .order("start_time", { ascending: false });
  if (error) throw new Error(`Réservations : ${error.message}`);

  const today = todayInZone(new Date());
  const rows: MyBookingRow[] = (data ?? []).map((b) => ({
    id: b.id,
    number: b.booking_number,
    status: b.status as BookingStatus,
    serviceName: (b.services as { name_fr: string } | null)?.name_fr ?? "Service",
    scheduledDate: b.scheduled_date,
    startTime: b.start_time,
    priceCents: b.price_cents,
  }));
  const isUpcoming = (r: MyBookingRow) => ACTIVE.includes(r.status) && r.scheduledDate >= today;
  return {
    upcoming: rows.filter(isUpcoming).reverse(),
    past: rows.filter((r) => !isUpcoming(r)),
  };
}
