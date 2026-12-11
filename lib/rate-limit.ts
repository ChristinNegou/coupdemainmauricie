import "server-only";

import { createHash } from "node:crypto";
import { headers } from "next/headers";

import { createAdminClient } from "@/lib/supabase/admin";

/** Adresse IP du client, hachée (on ne stocke jamais l'IP en clair — Loi 25). */
export async function getClientFingerprint(): Promise<string> {
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "inconnue";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

/**
 * Retourne true si la requête est permise. En cas de panne de la base, on laisse passer
 * (mieux vaut un message de plus qu'un formulaire bloqué), mais on journalise.
 */
export async function checkRateLimit(
  scope: string,
  options: { limit: number; windowSeconds: number },
): Promise<boolean> {
  const key = `${scope}:${await getClientFingerprint()}`;
  const { data, error } = await createAdminClient().rpc("check_rate_limit", {
    p_key: key,
    p_limit: options.limit,
    p_window_seconds: options.windowSeconds,
  });
  if (error) {
    console.error("[rate-limit] vérification impossible :", error.message);
    return true;
  }
  return data === true;
}
