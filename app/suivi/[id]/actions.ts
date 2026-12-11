"use server";

import { refresh } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { verifyBookingToken } from "@/lib/booking-links";
import {
  cancelByClient,
  cancellationMessage,
  ClientCancellationError,
} from "@/lib/client-cancellation";
import { checkRateLimit } from "@/lib/rate-limit";

/** Annulation depuis le lien « Gérer ma réservation » (jeton signé, sans compte). */
export async function cancelLinkedBooking(bookingId: string, token: string): Promise<ActionResult> {
  if (!(await checkRateLimit("booking-link-cancel", { limit: 10, windowSeconds: 3600 }))) {
    return { ok: false, message: "Trop de tentatives. Réessayez plus tard." };
  }
  if (!verifyBookingToken(bookingId, token)) {
    return { ok: false, message: "Lien invalide. Utilisez le lien reçu par courriel." };
  }
  try {
    const result = await cancelByClient(bookingId, null);
    refresh();
    return { ok: true, message: cancellationMessage(result) };
  } catch (error) {
    if (error instanceof ClientCancellationError) return { ok: false, message: error.message };
    console.error("[suivi] annulation :", error);
    return { ok: false, message: "Annulation impossible. Réessayez ou appelez-nous." };
  }
}
