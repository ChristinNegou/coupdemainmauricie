import { z } from "zod";

/** Schéma partagé client/serveur du formulaire de contact (MANUEL §7.1). */
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Indiquez votre nom.").max(100, "100 caractères au maximum."),
  email: z.email("Indiquez une adresse courriel valide.").trim().max(200),
  phone: z
    .string()
    .trim()
    .max(30, "30 caractères au maximum.")
    .refine(
      (v) => v === "" || /^[0-9 +().-]{7,}$/.test(v),
      "Indiquez un numéro de téléphone valide.",
    ),
  message: z
    .string()
    .trim()
    .min(10, "Votre message doit contenir au moins 10 caractères.")
    .max(5000, "5 000 caractères au maximum."),
  /** Piège à robots : champ invisible qui doit rester vide. */
  website: z.string().max(0).optional().or(z.literal("")),
});

export type ContactInput = z.input<typeof contactSchema>;
