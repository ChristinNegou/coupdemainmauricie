import { getAdminOrNull, parsePeriod } from "@/lib/admin-route";
import { addDays, todayInZone, zonedToUtc } from "@/lib/availability";
import { centsForCsv, toCsv } from "@/lib/csv";
import { createAdminClient } from "@/lib/supabase/admin";

const KIND: Record<string, string> = {
  full: "paiement",
  deposit: "dépôt",
  balance: "solde",
  refund: "remboursement",
};
const STATUS: Record<string, string> = {
  pending: "en cours",
  succeeded: "réussi",
  failed: "échoué",
  refunded: "remboursé",
};

/** Export CSV des paiements et remboursements d'une période (comptabilité). */
export async function GET(request: Request) {
  const admin = await getAdminOrNull();
  if (!admin) return new Response("Accès refusé", { status: 403 });
  const period = parsePeriod(new URL(request.url), todayInZone(new Date()));
  if (!period) return new Response("Période invalide", { status: 400 });

  const { data, error } = await createAdminClient()
    .from("payments")
    .select(
      "created_at, kind, status, amount_cents, stripe_payment_intent_id, stripe_refund_id, bookings(booking_number, contact_name, contact_email, services(name_fr))",
    )
    .gte("created_at", zonedToUtc(period.from, "00:00").toISOString())
    .lt("created_at", zonedToUtc(addDays(period.to, 1), "00:00").toISOString())
    .order("created_at");
  if (error) return new Response("Export impossible", { status: 500 });

  const csv = toCsv(
    [
      "Date",
      "Réservation",
      "Client",
      "Courriel",
      "Service",
      "Type",
      "Statut",
      "Montant ($)",
      "Paiement Stripe",
      "Remboursement Stripe",
    ],
    data.map((p) => [
      new Date(p.created_at).toLocaleString("fr-CA", { timeZone: "America/Toronto" }),
      p.bookings?.booking_number,
      p.bookings?.contact_name,
      p.bookings?.contact_email,
      p.bookings?.services?.name_fr,
      KIND[p.kind] ?? p.kind,
      STATUS[p.status] ?? p.status,
      centsForCsv(p.kind === "refund" ? -p.amount_cents : p.amount_cents),
      p.stripe_payment_intent_id,
      p.stripe_refund_id,
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="paiements_${period.from}_${period.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
