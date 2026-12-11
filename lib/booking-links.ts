import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { env } from "@/lib/env";

/**
 * Lien « Gérer ma réservation » envoyé par courriel : permet à un client, avec ou sans
 * compte, de voir sa réservation, télécharger sa facture et l'annuler.
 * Jeton = HMAC-SHA256(id de réservation) avec BOOKING_LINK_SECRET (non devinable).
 */
export function bookingToken(bookingId: string): string {
  return createHmac("sha256", env.BOOKING_LINK_SECRET)
    .update(`booking:${bookingId}`)
    .digest("base64url");
}

export function verifyBookingToken(bookingId: string, token: string | undefined | null): boolean {
  if (!token || !/^[0-9a-f-]{36}$/.test(bookingId)) return false;
  const expected = Buffer.from(bookingToken(bookingId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function manageBookingUrl(bookingId: string): string {
  const base = env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  return `${base}/suivi/${bookingId}?t=${bookingToken(bookingId)}`;
}
