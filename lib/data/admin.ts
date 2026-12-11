import "server-only";

import { addDays, todayInZone, weekdayOf, zonedToUtc } from "@/lib/availability";
import { requireAdmin } from "@/lib/auth";
import { BOOKING_STATUS_LABELS, type BookingStatus } from "@/lib/booking-status";
import { getPaymentSummary } from "@/lib/payments/refunds";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Lectures de l'administration. CHAQUE fonction revérifie le rôle admin (MANUEL §7.4) :
 * le client « service role » ne doit jamais servir sans cette vérification.
 */

export const ACTIVE_STATUSES: BookingStatus[] = [
  "requested",
  "confirmed",
  "in_progress",
  "completed",
  "paid",
];

const BOOKING_LIST_COLUMNS =
  "id, booking_number, status, scheduled_date, start_time, estimated_hours, workers, city, contact_name, contact_email, contact_phone, price_cents, created_at, services(slug, name_fr)";

export type AdminBookingRow = {
  id: string;
  booking_number: string;
  status: BookingStatus;
  scheduled_date: string;
  start_time: string;
  estimated_hours: number;
  workers: number;
  city: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  price_cents: number;
  created_at: string;
  services: { slug: string; name_fr: string } | null;
};

/** Nettoie une recherche libre avant de l'insérer dans un filtre PostgREST. */
export function sanitizeSearch(q: string | undefined): string {
  return (q ?? "")
    .replace(/[^\p{L}\p{N}@.\- ']/gu, " ")
    .trim()
    .slice(0, 80);
}

/** Lundi de la semaine contenant `date` (AAAA-MM-JJ). */
export function startOfWeek(date: string): string {
  return addDays(date, -((weekdayOf(date) + 6) % 7));
}

function monthBounds(today: string): { from: string; to: string } {
  const [y, m] = today.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { from: `${today.slice(0, 7)}-01`, to: next };
}

// -----------------------------------------------------------------------------
// Tableau de bord
// -----------------------------------------------------------------------------
export async function getDashboard() {
  await requireAdmin();
  const db = createAdminClient();
  const today = todayInZone(new Date());
  const weekEnd = addDays(today, 6);
  const month = monthBounds(today);

  const [upcoming, pending, payments, alerts] = await Promise.all([
    db
      .from("bookings")
      .select(BOOKING_LIST_COLUMNS)
      .in("status", ACTIVE_STATUSES)
      .gte("scheduled_date", today)
      .lte("scheduled_date", weekEnd)
      .order("scheduled_date")
      .order("start_time"),
    db
      .from("bookings")
      .select(BOOKING_LIST_COLUMNS)
      .eq("status", "requested")
      .order("scheduled_date")
      .limit(20),
    db
      .from("payments")
      .select("kind, status, amount_cents")
      .gte("created_at", zonedToUtc(month.from, "00:00").toISOString())
      .lt("created_at", zonedToUtc(month.to, "00:00").toISOString()),
    db
      .from("audit_log")
      .select("id, action, entity_id, payload, created_at")
      .in("action", ["booking.paid_after_expiry", "stripe.webhook_error", "payment.checkout_error"])
      .gte("created_at", new Date(Date.now() - 14 * 86_400_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  for (const r of [upcoming, pending, payments, alerts]) {
    if (r.error) throw new Error(`Tableau de bord : ${r.error.message}`);
  }

  let receivedCents = 0;
  let refundedCents = 0;
  for (const p of payments.data ?? []) {
    if (p.kind === "refund") {
      if (p.status === "succeeded" || p.status === "pending") refundedCents += p.amount_cents;
    } else if (p.status === "succeeded" || p.status === "refunded") {
      receivedCents += p.amount_cents;
    }
  }

  const week = (upcoming.data ?? []) as unknown as AdminBookingRow[];
  return {
    today,
    todayBookings: week.filter((b) => b.scheduled_date === today),
    weekBookings: week,
    pending: (pending.data ?? []) as unknown as AdminBookingRow[],
    revenue: { receivedCents, refundedCents, netCents: receivedCents - refundedCents },
    alerts: alerts.data ?? [],
  };
}

// -----------------------------------------------------------------------------
// Liste des réservations
// -----------------------------------------------------------------------------
export const PAGE_SIZE = 25;

export async function listBookings(filters: {
  status?: string;
  service?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
}) {
  await requireAdmin();
  const db = createAdminClient();
  const page = Math.max(1, filters.page ?? 1);

  let query = db
    .from("bookings")
    .select(
      filters.service
        ? BOOKING_LIST_COLUMNS.replace("services(", "services!inner(")
        : BOOKING_LIST_COLUMNS,
      { count: "exact" },
    )
    .order("scheduled_date", { ascending: false })
    .order("start_time", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (filters.status && filters.status in BOOKING_STATUS_LABELS)
    query = query.eq("status", filters.status as BookingStatus);
  else query = query.neq("status", "expired");
  if (filters.service) query = query.eq("services.slug", filters.service);
  if (filters.from && /^\d{4}-\d{2}-\d{2}$/.test(filters.from))
    query = query.gte("scheduled_date", filters.from);
  if (filters.to && /^\d{4}-\d{2}-\d{2}$/.test(filters.to))
    query = query.lte("scheduled_date", filters.to);
  const q = sanitizeSearch(filters.q);
  if (q) {
    query = query.or(
      `booking_number.ilike.%${q}%,contact_name.ilike.%${q}%,contact_email.ilike.%${q}%,contact_phone.ilike.%${q}%`,
    );
  }

  const { data, count, error } = await query;
  if (error) throw new Error(`Liste des réservations : ${error.message}`);
  return {
    rows: (data ?? []) as unknown as AdminBookingRow[],
    total: count ?? 0,
    page,
    pages: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)),
  };
}

// -----------------------------------------------------------------------------
// Détail d'une réservation
// -----------------------------------------------------------------------------
export async function getBookingDetail(id: string) {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = createAdminClient();

  const { data: booking, error } = await db
    .from("bookings")
    .select("*, services(slug, name_fr, requires_two_addresses)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Réservation : ${error.message}`);
  if (!booking) return null;

  const [payments, photos, history, account, summary, invoice] = await Promise.all([
    db
      .from("payments")
      .select(
        "id, kind, status, amount_cents, stripe_payment_intent_id, stripe_refund_id, created_at",
      )
      .eq("booking_id", id)
      .order("created_at"),
    db.from("booking_photos").select("id, storage_path").eq("booking_id", id),
    db
      .from("audit_log")
      .select("id, action, actor_id, payload, created_at")
      .eq("entity_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    booking.client_id
      ? db.from("profiles").select("id, full_name, email").eq("id", booking.client_id).maybeSingle()
      : Promise.resolve({ data: null }),
    getPaymentSummary(id),
    db.from("invoices").select("invoice_number, pdf_path").eq("booking_id", id).maybeSingle(),
  ]);

  // Photos privées : liens signés valables 1 h.
  const photoUrls: string[] = [];
  for (const photo of photos.data ?? []) {
    const { data } = await db.storage
      .from("booking-photos")
      .createSignedUrl(photo.storage_path, 3600);
    if (data?.signedUrl) photoUrls.push(data.signedUrl);
  }

  return {
    booking,
    payments: payments.data ?? [],
    photoUrls,
    history: history.data ?? [],
    account: account.data,
    summary,
    invoice: invoice.data,
  };
}

// -----------------------------------------------------------------------------
// Calendrier
// -----------------------------------------------------------------------------
export async function getCalendarBookings(from: string, to: string) {
  await requireAdmin();
  const db = createAdminClient();
  const { data, error } = await db
    .from("bookings")
    .select(BOOKING_LIST_COLUMNS)
    .in("status", ACTIVE_STATUSES)
    .gte("scheduled_date", from)
    .lte("scheduled_date", to)
    .order("start_time");
  if (error) throw new Error(`Calendrier : ${error.message}`);
  return (data ?? []) as unknown as AdminBookingRow[];
}

// -----------------------------------------------------------------------------
// Clients (regroupés par courriel ; avec ou sans compte)
// -----------------------------------------------------------------------------
export type AdminClient = {
  email: string;
  name: string;
  phone: string;
  hasAccount: boolean;
  bookings: number;
  spentCents: number;
  lastDate: string;
};

export async function listClients(search?: string): Promise<AdminClient[]> {
  await requireAdmin();
  const db = createAdminClient();
  const { data, error } = await db
    .from("bookings")
    .select(
      "contact_email, contact_name, contact_phone, client_id, scheduled_date, status, payments(kind, status, amount_cents)",
    )
    .neq("status", "expired")
    .order("scheduled_date", { ascending: false })
    .limit(5000);
  if (error) throw new Error(`Clients : ${error.message}`);

  const clients = new Map<string, AdminClient>();
  for (const b of data ?? []) {
    const key = b.contact_email.toLowerCase();
    const c =
      clients.get(key) ??
      ({
        email: key,
        name: b.contact_name,
        phone: b.contact_phone,
        hasAccount: false,
        bookings: 0,
        spentCents: 0,
        lastDate: b.scheduled_date,
      } satisfies AdminClient);
    c.bookings += 1;
    c.hasAccount ||= !!b.client_id;
    for (const p of b.payments) {
      if (p.kind === "refund") {
        if (p.status === "succeeded" || p.status === "pending") c.spentCents -= p.amount_cents;
      } else if (p.status === "succeeded" || p.status === "refunded") {
        c.spentCents += p.amount_cents;
      }
    }
    clients.set(key, c);
  }

  const q = sanitizeSearch(search).toLowerCase();
  return [...clients.values()].filter(
    (c) => !q || c.email.includes(q) || c.name.toLowerCase().includes(q) || c.phone.includes(q),
  );
}

export async function getClientBookings(email: string) {
  await requireAdmin();
  const db = createAdminClient();
  const { data, error } = await db
    .from("bookings")
    .select(BOOKING_LIST_COLUMNS)
    .eq("contact_email", email.toLowerCase())
    .order("scheduled_date", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Historique du client : ${error.message}`);
  return (data ?? []) as unknown as AdminBookingRow[];
}

// -----------------------------------------------------------------------------
// Services, disponibilités, paramètres (lecture fraîche, y compris services inactifs)
// -----------------------------------------------------------------------------
export async function getServicesAdmin() {
  await requireAdmin();
  const { data, error } = await createAdminClient()
    .from("services")
    .select("*")
    .order("sort_order");
  if (error) throw new Error(`Services : ${error.message}`);
  return data;
}

export async function getAvailabilityAdmin() {
  await requireAdmin();
  const db = createAdminClient();
  const today = todayInZone(new Date());
  const [rules, blackouts] = await Promise.all([
    db.from("availability_rules").select("*").order("weekday"),
    db.from("blackout_dates").select("*").gte("date", today).order("date"),
  ]);
  if (rules.error || blackouts.error) throw new Error("Lecture des disponibilités impossible.");
  return { rules: rules.data, blackouts: blackouts.data };
}

export async function getSettingsAdmin() {
  await requireAdmin();
  const { data, error } = await createAdminClient()
    .from("settings")
    .select("*")
    .eq("singleton", true)
    .single();
  if (error) throw new Error(`Paramètres : ${error.message}`);
  return data;
}
