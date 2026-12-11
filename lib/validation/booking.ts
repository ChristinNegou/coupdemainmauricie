import { z } from "zod";

import { email, fullName, phone } from "@/lib/validation/auth";

/** Photos : 5 au maximum, 5 Mo chacune, images seulement (MANUEL §7.2). */
export const MAX_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;
export const MAX_ESTIMATED_HOURS = 12;

/** Règles du service choisi, appliquées en plus du schéma de base. */
export type ServiceRules = {
  slug: string;
  minHours: number;
  maxWorkers: number;
  requiresTwoAddresses: boolean;
};

const optionalText = (max: number) => z.string().trim().max(max, `${max} caractères au maximum.`);

export const photoMetaSchema = z.object({
  name: z.string().max(200),
  type: z.enum(PHOTO_TYPES, "Format de photo non accepté (JPEG, PNG, WebP ou HEIC)."),
  size: z
    .number()
    .int()
    .positive()
    .max(MAX_PHOTO_BYTES, "Chaque photo doit faire 5 Mo au maximum."),
});

export const bookingBaseSchema = z.object({
  serviceSlug: z.string().min(1, "Choisissez un service."),
  // Détails
  workers: z.number("Indiquez le nombre de travailleurs.").int().min(1),
  estimatedHours: z
    .number("Indiquez le nombre d'heures estimé.")
    .min(0.5)
    .max(MAX_ESTIMATED_HOURS, `${MAX_ESTIMATED_HOURS} heures au maximum.`)
    .refine((v) => Number.isInteger(v * 2), "Par tranches de 30 minutes."),
  description: optionalText(2000),
  // Lieu
  addressFrom: z.string().trim().min(5, "Indiquez l'adresse complète.").max(200),
  addressTo: optionalText(200),
  city: z.string().trim().min(2, "Indiquez la ville.").max(100),
  postalCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]\d[A-Z] ?\d[A-Z]\d$/, "Code postal invalide (ex. G9A 1A1)."),
  floor: optionalText(30),
  elevator: z.enum(["", "oui", "non"]),
  parking: optionalText(300),
  // Date et heure
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choisissez une date."),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Choisissez une heure."),
  // Coordonnées (avec ou sans compte)
  contactName: fullName,
  contactEmail: email,
  contactPhone: phone,
  // Récapitulatif
  acceptTerms: z.boolean().refine((v) => v, "Vous devez accepter les conditions de service."),
  photos: z.array(photoMetaSchema).max(MAX_PHOTOS, `${MAX_PHOTOS} photos au maximum.`),
});

export type BookingInput = z.input<typeof bookingBaseSchema>;
export type BookingData = z.output<typeof bookingBaseSchema>;

/** Schéma complet pour un service donné (utilisé par le formulaire ET par le serveur). */
export function buildBookingSchema(rules: ServiceRules | null) {
  return bookingBaseSchema.superRefine((v, ctx) => {
    if (!rules) {
      ctx.addIssue({ code: "custom", path: ["serviceSlug"], message: "Choisissez un service." });
      return;
    }
    if (v.workers > rules.maxWorkers) {
      ctx.addIssue({
        code: "custom",
        path: ["workers"],
        message: `${rules.maxWorkers} travailleur${rules.maxWorkers > 1 ? "s" : ""} au maximum pour ce service.`,
      });
    }
    if (v.estimatedHours < rules.minHours) {
      ctx.addIssue({
        code: "custom",
        path: ["estimatedHours"],
        message: `Minimum de ${String(rules.minHours).replace(".", ",")} h pour ce service.`,
      });
    }
    if (rules.requiresTwoAddresses && v.addressTo.length < 5) {
      ctx.addIssue({
        code: "custom",
        path: ["addressTo"],
        message: "Indiquez l'adresse d'arrivée.",
      });
    }
  });
}

/** Regroupe étage, ascenseur et stationnement dans bookings.access_notes. */
export function formatAccessNotes(
  v: Pick<BookingData, "floor" | "elevator" | "parking">,
): string | null {
  const parts = [
    v.floor ? `Étage : ${v.floor}` : null,
    v.elevator ? `Ascenseur : ${v.elevator}` : null,
    v.parking ? `Stationnement : ${v.parking}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" — ") : null;
}
