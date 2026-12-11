import "server-only";

import { canTransition, type ActorKind, type BookingStatus } from "@/lib/booking-status";
import type { Json } from "@/lib/supabase/database.types";
import { createAdminClient } from "@/lib/supabase/admin";

export type Actor = { kind: ActorKind; id?: string | null };

export class TransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransitionError";
  }
}

/**
 * SEULE fonction autorisée à changer le statut d'une réservation (MANUEL §6).
 * - refuse toute transition non listée dans lib/booking-status.ts ;
 * - mise à jour conditionnelle (« WHERE status = ancien ») : deux traitements
 *   simultanés ne peuvent pas appliquer la même transition deux fois ;
 * - inscrit chaque changement dans audit_log.
 * Les effets de bord (remboursement, courriel — phase 8) sont faits par l'appelant.
 */
export async function transitionBooking(
  bookingId: string,
  to: BookingStatus,
  actor: Actor,
  details: { reason?: string; payload?: Record<string, Json> } = {},
): Promise<{ from: BookingStatus; to: BookingStatus }> {
  const db = createAdminClient();

  const { data: booking, error } = await db
    .from("bookings")
    .select("status")
    .eq("id", bookingId)
    .maybeSingle();
  if (error) throw new Error(`Lecture de la réservation impossible : ${error.message}`);
  if (!booking) throw new TransitionError("Réservation introuvable.");

  const from = booking.status;
  if (!canTransition(from, to, actor.kind)) {
    throw new TransitionError(`Transition refusée : ${from} → ${to} (${actor.kind}).`);
  }

  const update: { status: BookingStatus; cancelled_at?: string; cancel_reason?: string | null } = {
    status: to,
  };
  if (to === "cancelled") {
    update.cancelled_at = new Date().toISOString();
    update.cancel_reason = details.reason ?? null;
  }

  const { data: updated, error: updateError } = await db
    .from("bookings")
    .update(update)
    .eq("id", bookingId)
    .eq("status", from)
    .select("id");
  if (updateError) throw new Error(`Mise à jour impossible : ${updateError.message}`);
  if (!updated?.length) {
    throw new TransitionError("La réservation a changé entre-temps ; réessayez.");
  }

  await db.from("audit_log").insert({
    actor_id: actor.id ?? null,
    action: `booking.${to}`,
    entity: "bookings",
    entity_id: bookingId,
    payload: { from, to, actor: actor.kind, reason: details.reason ?? null, ...details.payload },
  });

  // Phase 8 : courriel au client à chaque changement de statut (MANUEL §6).
  return { from, to };
}
