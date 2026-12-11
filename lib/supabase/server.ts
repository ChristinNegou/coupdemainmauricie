import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { env } from "@/lib/env";

import type { Database } from "./database.types";

/**
 * Client Supabase lié à la session de l'utilisateur (cookies). Soumis à la RLS.
 * À créer à chaque requête. Dans un Server Component, l'écriture des cookies est
 * impossible : le proxy (proxy.ts) se charge de rafraîchir la session.
 */
export async function createServerSupabase() {
  const cookieStore = await cookies();
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            for (const { name, value, options } of cookiesToSet)
              cookieStore.set(name, value, options);
          } catch {
            // Appelé depuis un Server Component : ignoré, le proxy rafraîchit la session.
          }
        },
      },
    },
  );
}
