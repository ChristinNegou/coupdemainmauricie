/**
 * Calcul des prix (MANUEL §4.1) — fonctions PURES, sans accès réseau ni base.
 *
 * Règles :
 *   heures_facturables = max(minimum, arrondi supérieur à l'incrément(durée réelle − pauses))
 *   taux_horaire       = taux_base + max(0, travailleurs − inclus) × taux_additionnel
 *   sous_total         = main-d'œuvre + frais_déplacement + extras
 *   TPS / TVQ          = arrondi(sous_total × taux), calculées séparément
 *   total              = sous_total + TPS + TVQ
 *   solde              = total − dépôt_payé   (négatif → remboursement)
 *
 * - Tous les montants sont des ENTIERS en cents (CAD). Aucun float pour l'argent.
 * - Arrondi « demi vers le haut » au cent, en arithmétique entière.
 * - Les taux de taxe viennent de la table `settings`, jamais du code.
 * - Ce module ne doit être utilisé pour FACTURER que côté serveur (MANUEL §2.4).
 *   Le navigateur peut l'importer pour AFFICHER une estimation, jamais pour facturer.
 */

/** Tarifs d'un service, copiés dans `bookings.rate_snapshot` à la réservation. */
export type RateSnapshot = {
  baseRateCents: number;
  includedWorkers: number;
  extraWorkerRateCents: number;
  /** Minimum facturé, en heures (ex. 3 ou 1.5). */
  minHours: number;
  /** Tranche de facturation après le minimum, en minutes (15 par défaut). */
  incrementMinutes: number;
  /** Frais retenus si le client annule moins de `cancellation_hours` avant le rendez-vous. */
  lateCancelFeeCents: number;
};

export type TaxSettings = {
  taxesEnabled: boolean;
  /** Ex. 0.05 */
  gstRate: number;
  /** Ex. 0.09975 */
  qstRate: number;
};

export type Extra = { label: string; amountCents: number };

export type PriceBreakdown = {
  billableMinutes: number;
  hourlyRateCents: number;
  laborCents: number;
  travelFeeCents: number;
  extrasCents: number;
  subtotalCents: number;
  gstCents: number;
  qstCents: number;
  totalCents: number;
};

export type FinalInvoice = PriceBreakdown & {
  depositAppliedCents: number;
  /** > 0 : à débiter ; < 0 : à rembourser ; 0 : rien à faire. */
  balanceCents: number;
};

export class PricingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricingError";
  }
}

const MS_PER_MINUTE = 60_000;
/** Précision des taux de taxe : 5 décimales (numeric(6,5) en base). */
const RATE_SCALE = 100_000;

// -----------------------------------------------------------------------------
// Utilitaires d'arithmétique entière
// -----------------------------------------------------------------------------

function assertNonNegativeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new PricingError(`${name} doit être un entier positif ou nul (reçu : ${value})`);
  }
}

function assertPositiveInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new PricingError(`${name} doit être un entier ≥ 1 (reçu : ${value})`);
  }
}

/** numérateur / dénominateur arrondi « demi vers le haut » (entiers ≥ 0). */
export function divideRoundHalfUp(numerator: number, denominator: number): number {
  assertNonNegativeInteger(numerator, "numérateur");
  assertPositiveInteger(denominator, "dénominateur");
  if (!Number.isSafeInteger(2 * numerator + denominator)) {
    throw new PricingError("Montant trop élevé pour un calcul exact");
  }
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/** Convertit un taux décimal (0.09975) en entier à l'échelle RATE_SCALE (9975). */
function rateToScaled(rate: number, name: string): number {
  if (!Number.isFinite(rate) || rate < 0 || rate >= 1) {
    throw new PricingError(`${name} invalide (reçu : ${rate})`);
  }
  return Math.round(rate * RATE_SCALE);
}

/** Convertit des heures (numeric(4,2) en base, ex. 2.5) en minutes entières. */
export function hoursToMinutes(hours: number): number {
  if (!Number.isFinite(hours) || hours < 0) {
    throw new PricingError(`Nombre d'heures invalide (reçu : ${hours})`);
  }
  return Math.round(hours * 60);
}

// -----------------------------------------------------------------------------
// Briques de calcul
// -----------------------------------------------------------------------------

/**
 * Minutes facturables à partir d'une durée réelle en minutes (peut être fractionnaire,
 * ex. 120.5 pour 2 h 00 min 30 s) : arrondi supérieur à l'incrément, puis minimum.
 */
export function computeBillableMinutes(workedMinutes: number, rates: RateSnapshot): number {
  if (!Number.isFinite(workedMinutes) || workedMinutes < 0) {
    throw new PricingError(`Durée travaillée invalide (reçu : ${workedMinutes})`);
  }
  assertPositiveInteger(rates.incrementMinutes, "incrementMinutes");
  const minMinutes = hoursToMinutes(rates.minHours);
  const rounded = Math.ceil(workedMinutes / rates.incrementMinutes) * rates.incrementMinutes;
  return Math.max(minMinutes, rounded);
}

/**
 * Taux horaire selon le nombre de travailleurs. Moins de travailleurs que le nombre
 * inclus ne réduit pas le taux de base (voir DECISIONS.md).
 */
export function computeHourlyRateCents(workers: number, rates: RateSnapshot): number {
  assertPositiveInteger(workers, "workers");
  assertNonNegativeInteger(rates.baseRateCents, "baseRateCents");
  assertPositiveInteger(rates.includedWorkers, "includedWorkers");
  assertNonNegativeInteger(rates.extraWorkerRateCents, "extraWorkerRateCents");
  const extraWorkers = Math.max(0, workers - rates.includedWorkers);
  return rates.baseRateCents + extraWorkers * rates.extraWorkerRateCents;
}

/** Taxes calculées séparément sur le sous-total ; 0 si taxes désactivées. */
export function computeTaxes(
  subtotalCents: number,
  tax: TaxSettings,
): { gstCents: number; qstCents: number } {
  assertNonNegativeInteger(subtotalCents, "subtotalCents");
  if (!tax.taxesEnabled) return { gstCents: 0, qstCents: 0 };
  const gst = rateToScaled(tax.gstRate, "gstRate");
  const qst = rateToScaled(tax.qstRate, "qstRate");
  return {
    gstCents: divideRoundHalfUp(subtotalCents * gst, RATE_SCALE),
    qstCents: divideRoundHalfUp(subtotalCents * qst, RATE_SCALE),
  };
}

function computeBreakdown(input: {
  billableMinutes: number;
  workers: number;
  rates: RateSnapshot;
  travelFeeCents: number;
  extras: readonly Extra[];
  tax: TaxSettings;
}): PriceBreakdown {
  const hourlyRateCents = computeHourlyRateCents(input.workers, input.rates);
  assertNonNegativeInteger(input.travelFeeCents, "travelFeeCents");

  let extrasCents = 0;
  for (const extra of input.extras) {
    assertNonNegativeInteger(extra.amountCents, `extra « ${extra.label} »`);
    extrasCents += extra.amountCents;
  }

  const laborCents = divideRoundHalfUp(input.billableMinutes * hourlyRateCents, 60);
  const subtotalCents = laborCents + input.travelFeeCents + extrasCents;
  const { gstCents, qstCents } = computeTaxes(subtotalCents, input.tax);

  return {
    billableMinutes: input.billableMinutes,
    hourlyRateCents,
    laborCents,
    travelFeeCents: input.travelFeeCents,
    extrasCents,
    subtotalCents,
    gstCents,
    qstCents,
    totalCents: subtotalCents + gstCents + qstCents,
  };
}

// -----------------------------------------------------------------------------
// API publique
// -----------------------------------------------------------------------------

/**
 * Estimation affichée au client (non facturée) à partir des heures estimées.
 * Le minimum et l'arrondi à l'incrément s'appliquent comme pour la facture finale.
 */
export function computeEstimate(input: {
  estimatedHours: number;
  workers: number;
  rates: RateSnapshot;
  travelFeeCents: number;
  tax: TaxSettings;
}): PriceBreakdown {
  const billableMinutes = computeBillableMinutes(hoursToMinutes(input.estimatedHours), input.rates);
  return computeBreakdown({ ...input, billableMinutes, extras: [] });
}

/**
 * Facture finale (MANUEL §4 étape C) à partir des heures réellement travaillées.
 * `rates` doit être le `rate_snapshot` de la réservation, pas les tarifs actuels.
 */
export function computeFinalInvoice(input: {
  startedAt: Date;
  endedAt: Date;
  breakMinutes: number;
  workers: number;
  rates: RateSnapshot;
  travelFeeCents: number;
  extras?: readonly Extra[];
  tax: TaxSettings;
  depositPaidCents: number;
}): FinalInvoice {
  const durationMs = input.endedAt.getTime() - input.startedAt.getTime();
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new PricingError("L'heure de fin doit être après l'heure de début");
  }
  assertNonNegativeInteger(input.breakMinutes, "breakMinutes");
  assertNonNegativeInteger(input.depositPaidCents, "depositPaidCents");

  const workedMinutes = durationMs / MS_PER_MINUTE - input.breakMinutes;
  if (workedMinutes < 0) {
    throw new PricingError("Les pauses dépassent la durée du travail");
  }

  const breakdown = computeBreakdown({
    billableMinutes: computeBillableMinutes(workedMinutes, input.rates),
    workers: input.workers,
    rates: input.rates,
    travelFeeCents: input.travelFeeCents,
    extras: input.extras ?? [],
    tax: input.tax,
  });

  return {
    ...breakdown,
    depositAppliedCents: input.depositPaidCents,
    balanceCents: breakdown.totalCents - input.depositPaidCents,
  };
}

/** Construit le RateSnapshot à partir d'une ligne de la table `services`. */
export function rateSnapshotFromService(service: {
  base_rate_cents: number;
  included_workers: number;
  extra_worker_rate_cents: number;
  min_hours: number;
  increment_minutes: number;
  late_cancel_fee_cents: number;
}): RateSnapshot {
  return {
    baseRateCents: service.base_rate_cents,
    includedWorkers: service.included_workers,
    extraWorkerRateCents: service.extra_worker_rate_cents,
    minHours: Number(service.min_hours),
    incrementMinutes: service.increment_minutes,
    lateCancelFeeCents: service.late_cancel_fee_cents,
  };
}

/** Construit les paramètres de taxe à partir de `settings` / `public_settings`. */
export function taxSettingsFromSettings(settings: {
  taxes_enabled: boolean | null;
  gst_rate: number | null;
  qst_rate: number | null;
}): TaxSettings {
  return {
    taxesEnabled: settings.taxes_enabled === true,
    gstRate: Number(settings.gst_rate ?? 0),
    qstRate: Number(settings.qst_rate ?? 0),
  };
}
