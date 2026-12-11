import { verifyBookingToken } from "@/lib/booking-links";
import { getInvoiceDownloadUrl } from "@/lib/invoices/issue";

/** Facture via le lien « Gérer ma réservation » (jeton signé). */
export async function GET(request: Request, { params }: RouteContext<"/suivi/[id]/facture">) {
  const { id } = await params;
  const token = new URL(request.url).searchParams.get("t");
  if (!verifyBookingToken(id, token)) return new Response("Lien invalide", { status: 404 });
  const url = await getInvoiceDownloadUrl(id);
  if (!url) return new Response("Aucune facture pour cette réservation", { status: 404 });
  return Response.redirect(url, 303);
}
