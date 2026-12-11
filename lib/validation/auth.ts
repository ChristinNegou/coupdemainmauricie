import { z } from "zod";

export const email = z.email("Indiquez une adresse courriel valide.").trim().toLowerCase().max(200);
const password = z
  .string()
  .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
  .max(72, "72 caractères au maximum.");

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Indiquez votre mot de passe."),
});

export const magicLinkSchema = z.object({ email });

export const fullName = z
  .string()
  .trim()
  .min(2, "Indiquez votre nom complet.")
  .max(100, "100 caractères au maximum.");

export const phone = z
  .string()
  .trim()
  .regex(/^[0-9 +().-]{10,20}$/, "Indiquez un numéro de téléphone valide (10 chiffres).");

export const signUpSchema = z.object({ fullName, email, phone, password });

export const forgotPasswordSchema = z.object({ email });

export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Les deux mots de passe ne correspondent pas.",
  });

export type SignInInput = z.input<typeof signInSchema>;
export type MagicLinkInput = z.input<typeof magicLinkSchema>;
export type SignUpInput = z.input<typeof signUpSchema>;
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;
export type NewPasswordInput = z.input<typeof newPasswordSchema>;
