/**
 * Cycle de vie d'une réservation (MANUEL §6) — règles PURES, sans accès à la base.
 * La seule fonction qui modifie un statut est transitionBooking() (lib/booking-transitions.ts),
 * qui s'appuie sur ces règles et refuse toute transition non listée ici.
 */
import type { Enums } from "@/lib/supabase/database.types";

export type BookingStatus = Enums<"booking_status">;

/** Qui déclenche la transition. */
export type ActorKind = "system" | "admin" | "client";

type Rule = { to: BookingStatus; actors: readonly ActorKind[] };

export const BOOKING_TRANSITIONS: Readonly<Record<BookingStatus, readonly Rule[]>> = {
  pending_payment: [
    { to: "requested", actors: ["system"] }, // paiement reçu (webhook)
    { to: "expired", actors: ["system"] }, // 30 min sans paiement
  ],
  requested: [
    { to: "confirmed", actors: ["admin"] },
    { to: "rejected", actors: ["admin"] }, // + remboursement complet
    { to: "cancelled", actors: ["client", "admin"] },
  ],
  confirmed: [
    { to: "in_progress", actors: ["admin"] },
    { to: "cancelled", actors: ["client", "admin"] },
  ],
  in_progress: [{ to: "completed", actors: ["admin"] }],
  completed: [
    { to: "paid", actors: ["system", "admin"] },
    { to: "payment_due", actors: ["system", "admin"] },
  ],
  payment_due: [{ to: "paid", actors: ["system", "admin"] }],
  // États finaux
  paid: [],
  rejected: [],
  cancelled: [],
  expired: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus, actor: ActorKind): boolean {
  return BOOKING_TRANSITIONS[from].some((rule) => rule.to === to && rule.actors.includes(actor));
}

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending_payment: "En attente du paiement",
  requested: "Demande reçue",
  confirmed: "Confirmée",
  rejected: "Refusée",
  in_progress: "En cours",
  completed: "Travail terminé",
  payment_due: "Solde à payer",
  paid: "Payée",
  cancelled: "Annulée",
  expired: "Expirée",
};
