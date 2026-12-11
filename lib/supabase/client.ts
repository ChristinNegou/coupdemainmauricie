"use client";

import { createBrowserClient } from "@supabase/ssr";

import { publicEnv } from "@/lib/env.public";

import type { Database } from "./database.types";

/** Client Supabase pour le navigateur (clé anonyme, soumis à la RLS). */
export function createBrowserSupabase() {
  return createBrowserClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
