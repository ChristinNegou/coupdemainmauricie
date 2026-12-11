import "server-only";

import { createClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";

import type { Database } from "./database.types";

/**
 * Client Supabase avec la clé service role : CONTOURNE LA RLS.
 * Serveur uniquement ("server-only"), et seulement après avoir vérifié côté serveur
 * que l'action est autorisée (MANUEL §2.4).
 */
export function createAdminClient() {
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
