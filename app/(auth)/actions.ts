"use server";

import type { AuthError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { AUTH_PATHS, safeNextPath } from "@/lib/auth-paths";
import { env } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  magicLinkSchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
  type ForgotPasswordInput,
  type MagicLinkInput,
  type NewPasswordInput,
  type SignInInput,
  type SignUpInput,
} from "@/lib/validation/auth";

/** Limite des envois de courriels (inscription, lien magique, réinitialisation). */
const EMAIL_RATE_LIMIT = { limit: 5, windowSeconds: 15 * 60 };
const TOO_MANY = "Trop de tentatives. Réessayez dans quelques minutes.";

function confirmUrl(next: string) {
  return `${env.NEXT_PUBLIC_SITE_URL}${AUTH_PATHS.confirm}?suivant=${encodeURIComponent(next)}`;
}

function invalid<T extends string>(error: z.ZodError): ActionResult<T> {
  return {
    ok: false,
    message: "Certains champs sont invalides.",
    fieldErrors: z.flattenError(error).fieldErrors as Partial<Record<T, string[]>>,
  };
}

/** Messages d'erreur Supabase traduits en français. */
function authErrorMessage(error: AuthError): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Courriel ou mot de passe incorrect.";
    case "email_not_confirmed":
      return "Confirmez d'abord votre adresse courriel : cliquez sur le lien reçu à l'inscription.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return TOO_MANY;
    case "weak_password":
      return "Ce mot de passe est trop faible. Choisissez-en un plus long ou plus varié.";
    case "same_password":
      return "Le nouveau mot de passe doit être différent de l'ancien.";
    case "user_already_exists":
    case "email_exists":
      return "Un compte existe déjà avec ce courriel. Connectez-vous ou réinitialisez votre mot de passe.";
    default:
      console.error("[auth]", error.code, error.message);
      return "Une erreur est survenue. Réessayez dans quelques instants.";
  }
}

export async function signIn(
  input: SignInInput,
  next?: string,
): Promise<ActionResult<keyof SignInInput>> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  if (!(await checkRateLimit("sign-in", { limit: 10, windowSeconds: 15 * 60 }))) {
    return { ok: false, message: TOO_MANY };
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, message: authErrorMessage(error) };

  redirect(safeNextPath(next));
}

export async function sendMagicLink(
  input: MagicLinkInput,
  next?: string,
): Promise<ActionResult<keyof MagicLinkInput>> {
  const parsed = magicLinkSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  if (!(await checkRateLimit("magic-link", EMAIL_RATE_LIMIT)))
    return { ok: false, message: TOO_MANY };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    // Pas de création de compte par lien magique : l'inscription demande nom et téléphone.
    options: { shouldCreateUser: false, emailRedirectTo: confirmUrl(safeNextPath(next)) },
  });
  // Réponse identique que le compte existe ou non (ne pas révéler les adresses inscrites).
  if (error && error.code !== "otp_disabled" && error.status !== 400 && error.status !== 422) {
    return { ok: false, message: authErrorMessage(error) };
  }
  return {
    ok: true,
    message: "Si un compte existe pour cette adresse, un lien de connexion vient d'y être envoyé.",
  };
}

export async function signUp(
  input: SignUpInput,
  next?: string,
): Promise<ActionResult<keyof SignUpInput>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  if (!(await checkRateLimit("sign-up", EMAIL_RATE_LIMIT))) return { ok: false, message: TOO_MANY };

  const { fullName, email, phone, password } = parsed.data;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: confirmUrl(safeNextPath(next)),
      // Lus par le trigger handle_new_user (le rôle n'y est jamais lu).
      data: { full_name: fullName, phone, preferred_language: "fr" },
    },
  });
  if (error) return { ok: false, message: authErrorMessage(error) };

  // Confirmation du courriel désactivée dans Supabase : session ouverte immédiatement.
  if (data.session) redirect(safeNextPath(next));

  return {
    ok: true,
    message: `Presque terminé : ouvrez le courriel envoyé à ${email} et cliquez sur le lien pour activer votre compte.`,
  };
}

export async function requestPasswordReset(
  input: ForgotPasswordInput,
): Promise<ActionResult<keyof ForgotPasswordInput>> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  if (!(await checkRateLimit("password-reset", EMAIL_RATE_LIMIT)))
    return { ok: false, message: TOO_MANY };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: confirmUrl(AUTH_PATHS.newPassword),
  });
  if (
    error &&
    (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")
  ) {
    return { ok: false, message: TOO_MANY };
  }
  if (error) console.error("[auth] reset:", error.code, error.message);
  return {
    ok: true,
    message:
      "Si un compte existe pour cette adresse, un lien pour choisir un nouveau mot de passe vient d'y être envoyé.",
  };
}

export async function updatePassword(
  input: NewPasswordInput,
): Promise<ActionResult<keyof NewPasswordInput>> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createServerSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) {
    return {
      ok: false,
      message: "Le lien a expiré. Demandez un nouveau lien de réinitialisation.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, message: authErrorMessage(error) };

  redirect(`${AUTH_PATHS.account}?mot-de-passe=modifie`);
}

export async function signOut(): Promise<void> {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/");
}
