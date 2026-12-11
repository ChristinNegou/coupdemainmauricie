"use client";

import { useEffect } from "react";

import { clearSavedBooking } from "@/components/booking/booking-wizard";

/** Efface la progression du formulaire une fois la réservation payée. */
export function ClearSavedBooking() {
  useEffect(() => clearSavedBooking(), []);
  return null;
}
