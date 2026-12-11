import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (!process.env.SUPABASE_SERVICE_ROLE_KEY && existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}
if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) {
  throw new Error("Les tests de bout en bout exigent une clé Stripe de TEST.");
}

export const STATE_FILE = "tests/e2e/.state.json";

export type E2EState = {
  client: { id: string; email: string; password: string };
  admin: { id: string; email: string; password: string };
  counters: { scope: string; year: number; last_value: number }[];
  /** Réservations créées (retrouvées même après l'anonymisation du compte). */
  bookingIds?: string[];
};

export function adminDb() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { persistSession: false },
    },
  );
}

export function readState(): E2EState {
  return JSON.parse(readFileSync(STATE_FILE, "utf8")) as E2EState;
}

export function rememberBooking(id: string) {
  const state = readState();
  state.bookingIds = [...(state.bookingIds ?? []), id];
  writeFileSync(STATE_FILE, JSON.stringify(state));
}
