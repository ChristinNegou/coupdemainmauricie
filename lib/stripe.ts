import "server-only";

import Stripe from "stripe";

import { env } from "@/lib/env";

/**
 * Client Stripe — SERVEUR UNIQUEMENT (MANUEL §2.4, §9).
 * Version d'API épinglée sur celle du SDK installé.
 */
export const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: "2026-11-18.endive",
  appInfo: { name: "coup-de-main-mauricie" },
});

/** Clé d'idempotence normalisée (MANUEL §9) : `${bookingId}-${kind}-${version}`. */
export function idempotencyKey(bookingId: string, kind: string, version: number | string = 1) {
  return `${bookingId}-${kind}-${version}`;
}
