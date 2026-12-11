import { describe, expect, it } from "vitest";

import {
  computeBillableMinutes,
  computeEstimate,
  computeFinalInvoice,
  computeHourlyRateCents,
  computeTaxes,
  divideRoundHalfUp,
  PricingError,
  rateSnapshotFromService,
  taxSettingsFromSettings,
  type RateSnapshot,
  type TaxSettings,
} from "@/lib/pricing";

// Tarifs par défaut du MANUEL §0 (identiques à supabase/seed.sql)
const DEMENAGEMENT: RateSnapshot = {
  baseRateCents: 12000,
  includedWorkers: 2,
  extraWorkerRateCents: 4500,
  minHours: 3,
  incrementMinutes: 15,
  lateCancelFeeCents: 10000,
};
const MANUTENTION: RateSnapshot = {
  baseRateCents: 5500,
  includedWorkers: 1,
  extraWorkerRateCents: 5000,
  minHours: 2,
  incrementMinutes: 15,
  lateCancelFeeCents: 5000,
};
const PLOMBERIE: RateSnapshot = {
  baseRateCents: 9500,
  includedWorkers: 1,
  extraWorkerRateCents: 0,
  minHours: 1,
  incrementMinutes: 15,
  lateCancelFeeCents: 7500,
};

const SANS_TAXES: TaxSettings = { taxesEnabled: false, gstRate: 0.05, qstRate: 0.09975 };
const AVEC_TAXES: TaxSettings = { taxesEnabled: true, gstRate: 0.05, qstRate: 0.09975 };

/** Construit une plage horaire le 2026-06-15 (fuseau UTC, sans importance ici). */
function plage(debut: string, fin: string) {
  return {
    startedAt: new Date(`2026-06-15T${debut}Z`),
    endedAt: new Date(`2026-06-15T${fin}Z`),
  };
}

function facture(overrides: Partial<Parameters<typeof computeFinalInvoice>[0]> = {}) {
  return computeFinalInvoice({
    ...plage("09:00:00", "12:00:00"),
    breakMinutes: 0,
    workers: 2,
    rates: DEMENAGEMENT,
    travelFeeCents: 0,
    tax: SANS_TAXES,
    depositPaidCents: 10000,
    ...overrides,
  });
}

// -----------------------------------------------------------------------------
// Cas obligatoires du MANUEL §4.1
// -----------------------------------------------------------------------------
describe("MANUEL §4.1 — cas obligatoires", () => {
  it("applique le minimum facturé", () => {
    // Déménagement de 1 h 30 → minimum de 3 h facturé
    const f = facture(plage("09:00:00", "10:30:00"));
    expect(f.billableMinutes).toBe(180);
    expect(f.laborCents).toBe(36000);
    expect(f.totalCents).toBe(36000);
  });

  it("arrondit 2 h 01 à 2 h 15", () => {
    const f = facture({
      ...plage("09:00:00", "11:01:00"),
      workers: 1,
      rates: MANUTENTION,
      depositPaidCents: 5000,
    });
    expect(f.billableMinutes).toBe(135);
    expect(f.laborCents).toBe(12375); // 2,25 h × 55 $
  });

  it("ajoute le taux par travailleur additionnel", () => {
    // Déménagement avec 3 déménageurs (2 inclus) : 120 $ + 45 $ = 165 $/h
    const f = facture({ workers: 3 });
    expect(f.hourlyRateCents).toBe(16500);
    expect(f.laborCents).toBe(49500);

    // Manutention avec 2 travailleurs (1 inclus) : 55 $ + 50 $ = 105 $/h
    expect(computeHourlyRateCents(2, MANUTENTION)).toBe(10500);
  });

  it("n'applique aucune taxe quand elles sont désactivées", () => {
    const f = facture({ tax: SANS_TAXES });
    expect(f.gstCents).toBe(0);
    expect(f.qstCents).toBe(0);
    expect(f.totalCents).toBe(f.subtotalCents);
  });

  it("calcule TPS et TVQ séparément quand elles sont activées", () => {
    const f = facture({ tax: AVEC_TAXES });
    expect(f.subtotalCents).toBe(36000);
    expect(f.gstCents).toBe(1800); // 5 %
    expect(f.qstCents).toBe(3591); // 9,975 %
    expect(f.totalCents).toBe(41391);
    expect(f.balanceCents).toBe(31391);
  });

  it("produit un solde négatif quand le dépôt dépasse le total (remboursement)", () => {
    // Plomberie : 30 min → minimum 1 h = 95 $ ; dépôt payé de 150 $
    const f = facture({
      ...plage("09:00:00", "09:30:00"),
      workers: 1,
      rates: PLOMBERIE,
      depositPaidCents: 15000,
    });
    expect(f.totalCents).toBe(9500);
    expect(f.depositAppliedCents).toBe(15000);
    expect(f.balanceCents).toBe(-5500);
  });

  it("ajoute les frais de déplacement au sous-total (et les taxe)", () => {
    const f = facture({ travelFeeCents: 2500, tax: AVEC_TAXES });
    expect(f.travelFeeCents).toBe(2500);
    expect(f.subtotalCents).toBe(38500);
    expect(f.gstCents).toBe(1925);
    expect(f.qstCents).toBe(3840); // 3840,375 → 3840
    expect(f.totalCents).toBe(44265);
  });
});

// -----------------------------------------------------------------------------
// Cas complémentaires
// -----------------------------------------------------------------------------
describe("heures facturables", () => {
  it("soustrait les pauses non facturées", () => {
    // 9 h-12 h 45 avec 45 min de pause = 3 h
    const f = facture({ ...plage("09:00:00", "12:45:00"), breakMinutes: 45 });
    expect(f.billableMinutes).toBe(180);
  });

  it("arrondit à la tranche supérieure même pour quelques secondes", () => {
    expect(computeBillableMinutes(120.5, MANUTENTION)).toBe(135);
    expect(computeBillableMinutes(135, MANUTENTION)).toBe(135);
  });

  it("gère un minimum fractionnaire (1,5 h)", () => {
    expect(computeBillableMinutes(10, { ...MANUTENTION, minHours: 1.5 })).toBe(90);
  });

  it("ne réduit pas le taux sous le nombre de travailleurs inclus", () => {
    expect(computeHourlyRateCents(1, DEMENAGEMENT)).toBe(12000);
  });
});

describe("arrondi au cent « demi vers le haut »", () => {
  it("arrondit 0,5 ¢ vers le haut", () => {
    expect(divideRoundHalfUp(5, 10)).toBe(1);
    expect(divideRoundHalfUp(4, 10)).toBe(0);
    expect(divideRoundHalfUp(15, 10)).toBe(2);
  });

  it("arrondit la TVQ demi vers le haut (20 $ → 1,995 $ → 2,00 $)", () => {
    expect(computeTaxes(2000, AVEC_TAXES)).toEqual({ gstCents: 100, qstCents: 200 });
  });

  it("arrondit la TPS demi vers le haut (10 ¢ → 0,5 ¢ → 1 ¢)", () => {
    expect(computeTaxes(10, AVEC_TAXES).gstCents).toBe(1);
    expect(computeTaxes(9, AVEC_TAXES).gstCents).toBe(0);
  });

  it("arrondit la main-d'œuvre quand le taux n'est pas divisible par 4", () => {
    const taux = { ...MANUTENTION, minHours: 0.25 };
    // 15 min × 45,02 $/h = 11,255 $ → 11,26 $
    expect(
      facture({
        ...plage("09:00:00", "09:15:00"),
        workers: 1,
        rates: { ...taux, baseRateCents: 4502 },
      }).laborCents,
    ).toBe(1126);
    // 15 min × 45,01 $/h = 11,2525 $ → 11,25 $
    expect(
      facture({
        ...plage("09:00:00", "09:15:00"),
        workers: 1,
        rates: { ...taux, baseRateCents: 4501 },
      }).laborCents,
    ).toBe(1125);
  });
});

describe("solde, extras", () => {
  it("donne un solde nul quand le dépôt couvre exactement le total", () => {
    const f = facture({ depositPaidCents: 36000 });
    expect(f.balanceCents).toBe(0);
  });

  it("ajoute les extras au sous-total", () => {
    const f = facture({
      extras: [
        { label: "Boîtes", amountCents: 3000 },
        { label: "Matelas", amountCents: 1500 },
      ],
    });
    expect(f.extrasCents).toBe(4500);
    expect(f.subtotalCents).toBe(40500);
  });

  it("ne produit que des entiers", () => {
    const f = facture({
      ...plage("09:00:00", "13:07:00"),
      workers: 4,
      tax: AVEC_TAXES,
      travelFeeCents: 1234,
    });
    for (const valeur of Object.values(f)) expect(Number.isInteger(valeur)).toBe(true);
  });
});

describe("estimation", () => {
  it("calcule l'estimation à partir des heures estimées", () => {
    const e = computeEstimate({
      estimatedHours: 4,
      workers: 2,
      rates: DEMENAGEMENT,
      travelFeeCents: 0,
      tax: AVEC_TAXES,
    });
    expect(e.billableMinutes).toBe(240);
    expect(e.subtotalCents).toBe(48000);
    expect(e.totalCents).toBe(48000 + 2400 + 4788);
  });

  it("applique le minimum à l'estimation", () => {
    const e = computeEstimate({
      estimatedHours: 1,
      workers: 2,
      rates: DEMENAGEMENT,
      travelFeeCents: 0,
      tax: SANS_TAXES,
    });
    expect(e.billableMinutes).toBe(180);
  });
});

describe("entrées invalides", () => {
  it("refuse une fin avant le début", () => {
    expect(() => facture(plage("12:00:00", "09:00:00"))).toThrow(PricingError);
  });

  it("refuse des pauses plus longues que le travail", () => {
    expect(() => facture({ breakMinutes: 200 })).toThrow(PricingError);
  });

  it("refuse 0 travailleur ou un nombre non entier", () => {
    expect(() => facture({ workers: 0 })).toThrow(PricingError);
    expect(() => facture({ workers: 1.5 })).toThrow(PricingError);
  });

  it("refuse les montants non entiers ou négatifs", () => {
    expect(() => facture({ travelFeeCents: 10.5 })).toThrow(PricingError);
    expect(() => facture({ depositPaidCents: -1 })).toThrow(PricingError);
    expect(() => facture({ extras: [{ label: "x", amountCents: -100 }] })).toThrow(PricingError);
  });

  it("refuse un taux de taxe invalide", () => {
    expect(() => computeTaxes(1000, { ...AVEC_TAXES, qstRate: 1.5 })).toThrow(PricingError);
  });

  it("refuse des heures estimées invalides", () => {
    const base = { workers: 2, rates: DEMENAGEMENT, travelFeeCents: 0, tax: SANS_TAXES };
    expect(() => computeEstimate({ ...base, estimatedHours: -1 })).toThrow(PricingError);
    expect(() => computeEstimate({ ...base, estimatedHours: Number.NaN })).toThrow(PricingError);
  });

  it("refuse une durée travaillée invalide", () => {
    expect(() => computeBillableMinutes(-5, MANUTENTION)).toThrow(PricingError);
    expect(() => computeBillableMinutes(Number.POSITIVE_INFINITY, MANUTENTION)).toThrow(
      PricingError,
    );
  });

  it("refuse un montant trop élevé pour un calcul exact", () => {
    expect(() => divideRoundHalfUp(Number.MAX_SAFE_INTEGER, 10)).toThrow(PricingError);
  });
});

describe("conversion depuis la base", () => {
  it("convertit une ligne services (numeric renvoyé en nombre ou texte)", () => {
    expect(
      rateSnapshotFromService({
        base_rate_cents: 12000,
        included_workers: 2,
        extra_worker_rate_cents: 4500,
        min_hours: 3,
        increment_minutes: 15,
        late_cancel_fee_cents: 10000,
      }),
    ).toEqual(DEMENAGEMENT);
  });

  it("convertit les paramètres de taxe (null → désactivé)", () => {
    expect(
      taxSettingsFromSettings({ taxes_enabled: null, gst_rate: null, qst_rate: null }),
    ).toEqual({
      taxesEnabled: false,
      gstRate: 0,
      qstRate: 0,
    });
    expect(
      taxSettingsFromSettings({ taxes_enabled: true, gst_rate: 0.05, qst_rate: 0.09975 }),
    ).toEqual(AVEC_TAXES);
  });
});
