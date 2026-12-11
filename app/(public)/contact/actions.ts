"use server";

import { z } from "zod";

import { env } from "@/lib/env";
import { sendEmail } from "@/lib/email/send";
import { checkRateLimit } from "@/lib/rate-limit";
import { contactSchema, type ContactInput } from "@/lib/validation/contact";

export type ContactResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: Partial<Record<keyof ContactInput, string[]>> };

/** 5 messages par heure et par adresse IP (hachée). */
const RATE_LIMIT = { limit: 5, windowSeconds: 3600 };

export async function sendContactMessage(input: ContactInput): Promise<ContactResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Certains champs sont invalides. Corrigez-les puis renvoyez le message.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  // Piège à robots rempli : on fait semblant que tout va bien, sans rien envoyer.
  if (parsed.data.website) return { ok: true };

  if (!(await checkRateLimit("contact", RATE_LIMIT))) {
    return {
      ok: false,
      message:
        "Trop de messages envoyés depuis votre connexion. Réessayez dans une heure ou appelez-nous.",
    };
  }

  const { name, email, phone, message } = parsed.data;
  const result = await sendEmail({
    to: env.ADMIN_NOTIFICATION_EMAIL,
    replyTo: email,
    subject: `Nouveau message de ${name} (formulaire de contact)`,
    text: [
      `Nom : ${name}`,
      `Courriel : ${email}`,
      `Téléphone : ${phone || "non fourni"}`,
      "",
      message,
    ].join("\n"),
  });

  if (!result.ok) {
    return {
      ok: false,
      message:
        "Le message n'a pas pu être envoyé. Réessayez dans quelques minutes ou appelez-nous.",
    };
  }
  return { ok: true };
}
