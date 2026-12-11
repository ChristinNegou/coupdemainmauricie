import { describe, expect, it } from "vitest";

import { buildInvoiceBreakdown, InvoiceMismatchError } from "@/lib/invoices/build";

const snapshot = {
  baseRateCents: 9000,
  includedWorkers: 2,
  extraWorkerRateCents: 4000,
  minHours: 3,
  incrementMinutes: 15,
  lateCancelFeeCents: 10000,
  serviceSlug: "demenagement",
  serviceName: "Déménagement",
  travelFeeCents: 0,
  taxesEnabled: false,
  gstRate: 0.05,
  qstRate: 0.09975,
  capturedAt: "2026-12-10T12:00:00Z",
};

describe("buildInvoiceBreakdown", () => {
  it("recalcule le prix payé à partir de l'instantané", () => {
    const b = buildInvoiceBreakdown({
      estimated_hours: 3,
      workers: 2,
      price_cents: 27000,
      rate_snapshot: snapshot,
    });
    expect(b.billableMinutes).toBe(180);
    expect(b.totalCents).toBe(27000);
    expect(b.gstCents + b.qstCents).toBe(0);
    expect(b.snapshot.serviceName).toBe("Déménagement");
  });

  it("applique les taxes figées dans l'instantané", () => {
    const b = buildInvoiceBreakdown({
      estimated_hours: 3,
      workers: 2,
      price_cents: 31043,
      rate_snapshot: { ...snapshot, taxesEnabled: true },
    });
    expect(b.subtotalCents).toBe(27000);
    expect(b.gstCents).toBe(1350);
    expect(b.qstCents).toBe(2693);
  });

  it("refuse une facture dont le total ne correspond pas au montant payé", () => {
    expect(() =>
      buildInvoiceBreakdown({
        estimated_hours: 3,
        workers: 2,
        price_cents: 26999,
        rate_snapshot: snapshot,
      }),
    ).toThrow(InvoiceMismatchError);
  });

  it("refuse un instantané incomplet", () => {
    expect(() =>
      buildInvoiceBreakdown({
        estimated_hours: 3,
        workers: 2,
        price_cents: 27000,
        rate_snapshot: { ...snapshot, baseRateCents: undefined },
      }),
    ).toThrow(InvoiceMismatchError);
  });
});
