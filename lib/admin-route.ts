import "server-only";

import { getCurrentUser } from "@/lib/auth";

/** Pour les gestionnaires de route admin : null si l'appelant n'est pas admin. */
export async function getAdminOrNull() {
  const user = await getCurrentUser();
  return user?.role === "admin" ? user : null;
}

/** Période AAAA-MM-JJ validée (par défaut : mois courant jusqu'à aujourd'hui). */
export function parsePeriod(url: URL, today: string): { from: string; to: string } | null {
  const from = url.searchParams.get("du") || `${today.slice(0, 7)}-01`;
  const to = url.searchParams.get("au") || today;
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(from) || !iso.test(to) || from > to) return null;
  return { from, to };
}
