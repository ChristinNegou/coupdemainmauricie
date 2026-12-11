import { isAuthorizedCron } from "@/lib/cron";
import { expireStaleBookings } from "@/lib/payments/checkout";

/**
 * Expire les réservations non payées depuis 30 min (MANUEL §6).
 * Appelée toutes les 15 min par le planificateur (voir DECISIONS.md).
 */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return new Response("Non autorisé", { status: 401 });
  const result = await expireStaleBookings();
  return Response.json(result);
}
