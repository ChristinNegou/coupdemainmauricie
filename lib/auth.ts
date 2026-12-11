import "server-only";

import { io } from "next/cache";
import { redirect } from "next/navigation";

import { AUTH_PATHS } from "@/lib/auth-paths";
import type { Tables } from "@/lib/supabase/database.types";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * Couche d'accès à l'utilisateur (Data Access Layer).
 * TOUTE vérification d'autorisation côté serveur passe par ici (MANUEL §2.4, §7.4).
 * Ces fonctions lisent les cookies : à appeler dans un composant placé sous <Suspense>,
 * dans une action serveur ou dans un gestionnaire de route.
 */
export type CurrentUser = Pick<
  Tables<"profiles">,
  "id" | "role" | "full_name" | "email" | "phone" | "preferred_language"
>;

/** Utilisateur connecté (jeton vérifié) ou null. Un compte supprimé est traité comme déconnecté. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Le client Supabase lit l'heure (Date.now) : jamais pendant un prérendu (Next 16).
  await io();
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name, email, phone, preferred_language, deleted_at")
    .eq("id", userId)
    .maybeSingle();
  if (!profile || profile.deleted_at) return null;

  const { deleted_at: _deleted, ...user } = profile;
  return user;
}

/** Exige une connexion ; sinon, redirige vers /connexion en revenant ensuite à `next`. */
export async function requireUser(next: string = AUTH_PATHS.account): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`${AUTH_PATHS.signIn}?suivant=${encodeURIComponent(next)}`);
  return user;
}

/** Exige le rôle admin (vérifié en base, jamais d'après le navigateur). */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser(AUTH_PATHS.admin);
  if (user.role !== "admin") redirect(AUTH_PATHS.account);
  return user;
}
