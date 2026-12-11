import { describe, expect, it } from "vitest";

import { computeCancellationRefund } from "@/lib/cancellation";

const startsAt = new Date("2027-01-12T14:00:00Z");
const base = { refundableCents: 66000, lateCancelFeeCents: 10000, startsAt, cancellationHours: 48 };

describe("computeCancellationRefund", () => {
  it("rembourse tout quand l'annulation est faite au moins 48 h avant", () => {
    const r = computeCancellationRefund({ ...base, now: new Date("2027-01-10T14:00:00Z") });
    expect(r).toEqual({ refundCents: 66000, feeCents: 0, late: false });
  });

  it("retient les frais quand l'annulation est tardive", () => {
    const r = computeCancellationRefund({ ...base, now: new Date("2027-01-10T14:00:01Z") });
    expect(r).toEqual({ refundCents: 56000, feeCents: 10000, late: true });
  });

  it("ne retient jamais plus que ce qui reste à rembourser", () => {
    const r = computeCancellationRefund({
      ...base,
      refundableCents: 4000,
      now: new Date("2027-01-12T10:00:00Z"),
    });
    expect(r).toEqual({ refundCents: 0, feeCents: 4000, late: true });
  });

  it("traite une annulation après l'heure prévue comme tardive", () => {
    const r = computeCancellationRefund({ ...base, now: new Date("2027-01-12T15:00:00Z") });
    expect(r.late).toBe(true);
  });
});
