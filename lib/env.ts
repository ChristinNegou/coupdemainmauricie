import "server-only";

import { z } from "zod";

/**
 * Validation des variables d'environnement (MANUEL §10).
 * Ce module est importé au démarrage du serveur (instrumentation.ts) :
 * s'il manque une variable ou si une valeur est invalide, le serveur refuse de démarrer.
 *
 * Ne JAMAIS importer ce fichier dans un composant client ("server-only" l'empêche).
 * Pour les variables publiques côté navigateur, utiliser `lib/env.public.ts`.
 */

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    NEXT_PUBLIC_SITE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),

    STRIPE_SECRET_KEY: z
      .string()
      .regex(/^sk_(test|live)_/, "doit commencer par sk_test_ ou sk_live_"),
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z
      .string()
      .regex(/^pk_(test|live)_/, "doit commencer par pk_test_ ou pk_live_"),
    STRIPE_WEBHOOK_SECRET: z.string().regex(/^whsec_/, "doit commencer par whsec_"),

    RESEND_API_KEY: z.string().regex(/^re_/, "doit commencer par re_"),
    EMAIL_FROM: z.string().min(3),
    ADMIN_NOTIFICATION_EMAIL: z.email(),

    CRON_SECRET: z.string().min(16, "au moins 16 caractères"),
    BOOKING_LINK_SECRET: z.string().min(32, "au moins 32 caractères"),
  })
  .superRefine((env, ctx) => {
    // MANUEL §13 : pas de clés Stripe live avant la phase 10 (mise en ligne).
    // Hors production, on exige des clés de test.
    if (env.NODE_ENV !== "production") {
      if (env.STRIPE_SECRET_KEY.startsWith("sk_live_")) {
        ctx.addIssue({
          code: "custom",
          path: ["STRIPE_SECRET_KEY"],
          message: "clé live interdite hors production",
        });
      }
      if (env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY.startsWith("pk_live_")) {
        ctx.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"],
          message: "clé live interdite hors production",
        });
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function parseEnv(): ServerEnv {
  const result = serverEnvSchema.safeParse(process.env);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(racine)"} : ${issue.message}`)
      .join("\n");
    throw new Error(
      `❌ Variables d'environnement manquantes ou invalides :\n${details}\n` +
        `Copiez .env.example vers .env.local et remplissez les valeurs.`,
    );
  }
  return result.data;
}

export const env: ServerEnv = parseEnv();
