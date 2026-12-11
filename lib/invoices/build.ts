import { computeEstimate, type PriceBreakdown, type RateSnapshot } from "@/lib/pricing";

/**
 * Valeurs figées au moment de la réservation (bookings.rate_snapshot).
 * La facture est recalculée à partir de ces valeurs, jamais à partir des tarifs actuels.
 */
export type BookingSnapshot = RateSnapshot & {
  serviceName: string;
  travelFeeCents: number;
  taxesEnabled: boolean;
  gstRate: number;
  qstRate: number;
};

export class InvoiceMismatchError extends Error {}

export function parseBookingSnapshot(value: unknown): BookingSnapshot {
  const v = (value ?? {}) as Record<string, unknown>;
  const num = (key: string) => {
    const n = Number(v[key]);
    if (!Number.isFinite(n) || n < 0)
      throw new InvoiceMismatchError(`Instantané invalide : ${key}`);
    return n;
  };
  return {
    baseRateCents: num("baseRateCents"),
    includedWorkers: num("includedWorkers"),
    extraWorkerRateCents: num("extraWorkerRateCents"),
    minHours: num("minHours"),
    incrementMinutes: num("incrementMinutes"),
    lateCancelFeeCents: num("lateCancelFeeCents"),
    travelFeeCents: num("travelFeeCents"),
    gstRate: num("gstRate"),
    qstRate: num("qstRate"),
    taxesEnabled: v.taxesEnabled === true,
    serviceName: typeof v.serviceName === "string" ? v.serviceName : "",
  };
}

/**
 * Détail de la facture d'une réservation payée en entier (prix fixe).
 * Lève InvoiceMismatchError si le recalcul ne donne pas exactement le montant payé.
 */
export function buildInvoiceBreakdown(booking: {
  estimated_hours: number;
  workers: number;
  price_cents: number;
  rate_snapshot: unknown;
}): PriceBreakdown & { snapshot: BookingSnapshot } {
  const snapshot = parseBookingSnapshot(booking.rate_snapshot);
  const breakdown = computeEstimate({
    estimatedHours: Number(booking.estimated_hours),
    workers: booking.workers,
    rates: snapshot,
    travelFeeCents: snapshot.travelFeeCents,
    tax: {
      taxesEnabled: snapshot.taxesEnabled,
      gstRate: snapshot.gstRate,
      qstRate: snapshot.qstRate,
    },
  });
  if (breakdown.totalCents !== booking.price_cents) {
    throw new InvoiceMismatchError(
      `Total recalculé ${breakdown.totalCents} ≠ prix payé ${booking.price_cents}`,
    );
  }
  return { ...breakdown, snapshot };
}
