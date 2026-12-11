import { describe, expect, it } from "vitest";

import { BOOKING_TRANSITIONS, canTransition, type BookingStatus } from "@/lib/booking-status";

describe("transitions de réservation (MANUEL §6)", () => {
  it("le webhook fait passer le dépôt payé à « requested », ou à « expired »", () => {
    expect(canTransition("pending_payment", "requested", "system")).toBe(true);
    expect(canTransition("pending_payment", "expired", "system")).toBe(true);
  });

  it("seul l'admin confirme, refuse ou démarre", () => {
    expect(canTransition("requested", "confirmed", "admin")).toBe(true);
    expect(canTransition("requested", "confirmed", "client")).toBe(false);
    expect(canTransition("requested", "rejected", "admin")).toBe(true);
    expect(canTransition("confirmed", "in_progress", "admin")).toBe(true);
    expect(canTransition("in_progress", "completed", "admin")).toBe(true);
  });

  it("le client peut annuler seulement une demande reçue ou confirmée", () => {
    expect(canTransition("requested", "cancelled", "client")).toBe(true);
    expect(canTransition("confirmed", "cancelled", "client")).toBe(true);
    expect(canTransition("in_progress", "cancelled", "client")).toBe(false);
    expect(canTransition("pending_payment", "cancelled", "client")).toBe(false);
  });

  it("facturation : completed → paid ou payment_due → paid", () => {
    expect(canTransition("completed", "paid", "system")).toBe(true);
    expect(canTransition("completed", "payment_due", "system")).toBe(true);
    expect(canTransition("payment_due", "paid", "system")).toBe(true);
  });

  it("refuse les sauts d'étape et tout retour en arrière", () => {
    expect(canTransition("pending_payment", "confirmed", "admin")).toBe(false);
    expect(canTransition("requested", "paid", "admin")).toBe(false);
    expect(canTransition("confirmed", "requested", "admin")).toBe(false);
  });

  it("les états finaux n'ont aucune sortie", () => {
    const finals: BookingStatus[] = ["paid", "rejected", "cancelled", "expired"];
    for (const s of finals) expect(BOOKING_TRANSITIONS[s]).toHaveLength(0);
  });
});
