import { describe, expect, it } from "vitest";

import { renderInvoicePdf, type InvoiceDocumentData } from "@/lib/invoices/pdf";

const data: InvoiceDocumentData = {
  invoiceNumber: "F-2026-0001",
  issuedAt: new Date("2026-12-10T17:00:00Z"),
  bookingNumber: "2026-0001",
  business: { name: "Coup de Main Mauricie", gstNumber: null, qstNumber: null, rbqNumber: null },
  client: { name: "Élodie Côté", email: "elodie@example.com", phone: "819-555-0100" },
  serviceName: "Déménagement",
  scheduledDateLabel: "mardi 12 janvier 2027",
  startTime: "08:00:00",
  workers: 2,
  estimatedHours: 3,
  address: "1 rue des Forges, Trois-Rivières G9A 2G4",
  billableMinutes: 180,
  hourlyRateCents: 9000,
  laborCents: 27000,
  travelFeeCents: 0,
  subtotalCents: 27000,
  taxesEnabled: false,
  gstRate: 0.05,
  qstRate: 0.09975,
  gstCents: 0,
  qstCents: 0,
  totalCents: 27000,
  paidCents: 27000,
  paidAt: new Date("2026-12-10T17:00:00Z"),
};

describe("renderInvoicePdf", () => {
  it("produit un PDF", async () => {
    const pdf = await renderInvoicePdf(data);
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1500);
  }, 30_000);
});
