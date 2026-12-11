import { z } from "zod";

import { parseMoneyToCents } from "@/lib/money-input";

export const money = z
  .string()
  .trim()
  .refine((v) => parseMoneyToCents(v) !== null, "Montant invalide (ex. 120 ou 49,99).");

export const serviceSchema = z
  .object({
    id: z.uuid(),
    nameFr: z.string().trim().min(2, "Nom requis.").max(80),
    descriptionFr: z.string().trim().max(500),
    baseRate: money,
    extraWorkerRate: money,
    lateCancelFee: money,
    includedWorkers: z.coerce.number().int().min(1).max(10),
    maxWorkers: z.coerce.number().int().min(1).max(10),
    minHours: z.coerce
      .number()
      .min(0.5)
      .max(12)
      .refine((v) => Number.isInteger(v * 2), "Par tranches de 30 minutes."),
    sortOrder: z.coerce.number().int().min(0).max(999),
    isActive: z.boolean(),
  })
  .refine((v) => v.maxWorkers >= v.includedWorkers, {
    path: ["maxWorkers"],
    message: "Doit être au moins égal au nombre inclus.",
  });

export type ServiceInput = z.input<typeof serviceSchema>;

// -----------------------------------------------------------------------------
// Disponibilités
// -----------------------------------------------------------------------------
const time = z.string().regex(/^\d{2}:\d{2}$/, "Heure invalide.");

export const openingDaySchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    open: z.boolean(),
    openTime: time,
    closeTime: time,
    maxBookings: z.coerce.number().int().min(0, "0 ou plus.").max(50),
  })
  .refine((d) => !d.open || d.closeTime > d.openTime, {
    path: ["closeTime"],
    message: "La fermeture doit suivre l'ouverture.",
  });

export const openingHoursSchema = z.object({ days: z.array(openingDaySchema).length(7) });
export type OpeningHoursInput = z.input<typeof openingHoursSchema>;

export const blackoutSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
  reason: z.string().trim().max(200),
});
export type BlackoutInput = z.input<typeof blackoutSchema>;

// -----------------------------------------------------------------------------
// Paramètres
// -----------------------------------------------------------------------------
/** « 9,975 » (%) → 0.09975 ; null si invalide. Max 5 décimales (colonne numeric(6,5)). */
export function percentToRate(input: string): number | null {
  const match = /^(\d{1,2})(?:[.,](\d{1,3}))?$/.exec(input.trim());
  if (!match) return null;
  const digits = `${match[1]}${(match[2] ?? "").padEnd(3, "0")}`; // pourcentage × 1000
  return Number(digits) / 100000;
}

const percent = z
  .string()
  .trim()
  .refine((v) => percentToRate(v) !== null, "Taux invalide (ex. 5 ou 9,975).");

export const settingsSchema = z
  .object({
    businessName: z.string().trim().min(2, "Nom requis.").max(120),
    taxesEnabled: z.boolean(),
    gstNumber: z.string().trim().max(40),
    qstNumber: z.string().trim().max(40),
    gstRate: percent,
    qstRate: percent,
    plumbingEnabled: z.boolean(),
    rbqLicenseNumber: z.string().trim().max(40),
    travelFee: money,
    cancellationHours: z.coerce.number().int().min(0).max(720),
    minNoticeHours: z.coerce.number().int().min(0).max(720),
    bookingHorizonDays: z.coerce.number().int().min(1).max(120, "120 jours au maximum."),
    privacyOfficerName: z.string().trim().max(120),
    privacyOfficerEmail: z.union([z.literal(""), z.email("Courriel invalide.")]),
  })
  .refine((v) => !v.taxesEnabled || (v.gstNumber && v.qstNumber), {
    path: ["taxesEnabled"],
    message: "Inscrivez les numéros de TPS et de TVQ avant d'activer les taxes.",
  })
  .refine((v) => !v.plumbingEnabled || v.rbqLicenseNumber, {
    path: ["plumbingEnabled"],
    message: "Inscrivez la licence RBQ avant d'activer la plomberie.",
  });
export type SettingsInput = z.input<typeof settingsSchema>;
