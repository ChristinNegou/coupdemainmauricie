import { connection } from "next/server";

import { isAuthorizedCron } from "@/lib/cron";
import { sendDueReminders } from "@/lib/notifications";

/**
 * Rappels de la veille (MANUEL §8) : réservations confirmées pour demain.
 * À appeler une fois par jour, en fin d'avant-midi (voir DECISIONS.md). Sans risque de
 * doublon si elle est appelée plusieurs fois.
 */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return new Response("Non autorisé", { status: 401 });
  await connection();
  const result = await sendDueReminders(new Date());
  return Response.json(result);
}
