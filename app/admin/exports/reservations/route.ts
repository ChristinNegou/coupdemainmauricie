import { getAdminOrNull, parsePeriod } from "@/lib/admin-route";
import { todayInZone } from "@/lib/availability";
import { BOOKING_STATUS_LABELS } from "@/lib/booking-status";
import { centsForCsv, toCsv } from "@/lib/csv";
import { createAdminClient } from "@/lib/supabase/admin";

/** Export CSV des réservations dont la date de rendez-vous est dans la période. */
export async function GET(request: Request) {
  const admin = await getAdminOrNull();
  if (!admin) return new Response("Accès refusé", { status: 403 });
  const period = parsePeriod(new URL(request.url), todayInZone(new Date()));
  if (!period) return new Response("Période invalide", { status: 400 });

  const { data, error } = await createAdminClient()
    .from("bookings")
    .select(
      "booking_number, status, scheduled_date, start_time, estimated_hours, workers, contact_name, contact_email, contact_phone, city, price_cents, created_at, services(name_fr)",
    )
    .gte("scheduled_date", period.from)
    .lte("scheduled_date", period.to)
    .neq("status", "expired")
    .order("scheduled_date");
  if (error) return new Response("Export impossible", { status: 500 });

  const csv = toCsv(
    [
      "Numéro",
      "Statut",
      "Date",
      "Heure",
      "Service",
      "Heures",
      "Travailleurs",
      "Client",
      "Courriel",
      "Téléphone",
      "Ville",
      "Prix ($)",
    ],
    data.map((b) => [
      b.booking_number,
      BOOKING_STATUS_LABELS[b.status],
      b.scheduled_date,
      b.start_time.slice(0, 5),
      b.services?.name_fr,
      String(b.estimated_hours).replace(".", ","),
      b.workers,
      b.contact_name,
      b.contact_email,
      b.contact_phone,
      b.city,
      centsForCsv(b.price_cents),
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reservations_${period.from}_${period.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
