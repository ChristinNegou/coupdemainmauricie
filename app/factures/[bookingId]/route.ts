import { getCurrentUser } from "@/lib/auth";
import { getInvoiceDownloadUrl } from "@/lib/invoices/issue";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Téléchargement d'une facture : réservé à l'admin et au client propriétaire de la
 * réservation. Redirige vers une URL signée de 5 minutes (bucket privé).
 * Les clients sans compte reçoivent la facture en pièce jointe du courriel de paiement.
 */
export async function GET(_request: Request, { params }: RouteContext<"/factures/[bookingId]">) {
  const { bookingId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(bookingId)) return new Response("Introuvable", { status: 404 });

  const user = await getCurrentUser();
  if (!user) return new Response("Connexion requise", { status: 401 });

  if (user.role !== "admin") {
    const { data: booking } = await createAdminClient()
      .from("bookings")
      .select("client_id")
      .eq("id", bookingId)
      .maybeSingle();
    if (!booking || booking.client_id !== user.id) {
      return new Response("Introuvable", { status: 404 });
    }
  }

  const url = await getInvoiceDownloadUrl(bookingId);
  if (!url) return new Response("Aucune facture pour cette réservation", { status: 404 });
  return Response.redirect(url, 303);
}
