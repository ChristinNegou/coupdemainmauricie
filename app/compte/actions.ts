"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";
import {
  cancelByClient,
  cancellationMessage,
  ClientCancellationError,
} from "@/lib/client-cancellation";
import { checkRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { profileSchema, type ProfileInput } from "@/lib/validation/account";

/** Modifier son nom et son téléphone (RLS : seulement son propre profil). */
export async function updateProfile(
  input: ProfileInput,
): Promise<ActionResult<keyof ProfileInput>> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Vérifiez les champs indiqués.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  const db = await createServerSupabase();
  const { error } = await db
    .from("profiles")
    .update({ full_name: parsed.data.fullName, phone: parsed.data.phone })
    .eq("id", user.id);
  if (error) return { ok: false, message: "Enregistrement impossible. Réessayez." };
  refresh();
  return { ok: true, message: "Profil enregistré." };
}

/** Annuler une de ses réservations (propriété vérifiée par RLS avant d'agir). */
export async function cancelMyBooking(bookingId: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!z.uuid().safeParse(bookingId).success)
    return { ok: false, message: "Réservation invalide." };
  const db = await createServerSupabase();
  const { data: own } = await db
    .from("bookings")
    .select("id")
    .eq("id", bookingId)
    .eq("client_id", user.id)
    .maybeSingle();
  if (!own) return { ok: false, message: "Réservation introuvable." };
  try {
    const result = await cancelByClient(bookingId, user.id);
    refresh();
    return { ok: true, message: cancellationMessage(result) };
  } catch (error) {
    if (error instanceof ClientCancellationError) return { ok: false, message: error.message };
    console.error("[compte] annulation :", error);
    return { ok: false, message: "Annulation impossible. Réessayez ou appelez-nous." };
  }
}

/**
 * Supprimer son compte et ses données (Loi 25). Refusé s'il reste une réservation en
 * cours. Les factures sont conservées (obligations fiscales), dissociées du compte.
 */
export async function deleteMyAccount(confirmation: string): Promise<ActionResult> {
  const user = await requireUser();
  if (confirmation.trim().toUpperCase() !== "SUPPRIMER") {
    return { ok: false, message: "Écrivez SUPPRIMER pour confirmer." };
  }
  if (!(await checkRateLimit("account-delete", { limit: 5, windowSeconds: 3600 }))) {
    return { ok: false, message: "Trop de tentatives. Réessayez plus tard." };
  }

  const admin = createAdminClient();
  const { data: bookings } = await admin.from("bookings").select("id").eq("client_id", user.id);
  const ids = (bookings ?? []).map((b) => b.id);

  const { error } = await admin.rpc("anonymize_client", { p_user_id: user.id });
  if (error) {
    if (error.message.includes("active_bookings")) {
      return {
        ok: false,
        message:
          "Vous avez une réservation en cours. Annulez-la d'abord, ou attendez qu'elle soit terminée.",
      };
    }
    console.error("[compte] suppression :", error.message);
    return { ok: false, message: "Suppression impossible. Écrivez-nous pour la compléter." };
  }

  // Photos des réservations (renseignements personnels, sans valeur fiscale)
  if (ids.length) {
    const { data: photos } = await admin
      .from("booking_photos")
      .select("storage_path")
      .in("booking_id", ids);
    const paths = (photos ?? []).map((p) => p.storage_path);
    if (paths.length) await admin.storage.from("booking-photos").remove(paths);
    await admin.from("booking_photos").delete().in("booking_id", ids);
  }

  await admin.from("audit_log").insert({
    action: "account.deleted",
    entity: "profiles",
    entity_id: user.id,
    payload: { bookings_anonymized: ids.length },
  });

  const { error: authError } = await admin.auth.admin.deleteUser(user.id);
  if (authError) console.error("[compte] suppression Auth :", authError.message);

  const db = await createServerSupabase();
  await db.auth.signOut();
  redirect("/compte-supprime");
}
