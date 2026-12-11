"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth";
import { CACHE_TAGS } from "@/lib/data/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  blackoutSchema,
  openingHoursSchema,
  type BlackoutInput,
  type OpeningHoursInput,
} from "@/lib/validation/admin";

async function audit(actorId: string, action: string, payload: Record<string, unknown>) {
  await createAdminClient()
    .from("audit_log")
    .insert({
      actor_id: actorId,
      action,
      entity: "availability",
      payload: JSON.parse(JSON.stringify(payload)),
    });
}

/** Heures d'ouverture et capacité par jour (un jour fermé = pas de règle). */
export async function saveOpeningHours(input: OpeningHoursInput): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = openingHoursSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Vérifiez les heures." };
  }
  const supabase = await createServerSupabase(); // RLS admin en plus
  const open = parsed.data.days.filter((d) => d.open);
  const closed = parsed.data.days.filter((d) => !d.open).map((d) => d.weekday);

  if (open.length) {
    const { error } = await supabase.from("availability_rules").upsert(
      open.map((d) => ({
        weekday: d.weekday,
        open_time: d.openTime,
        close_time: d.closeTime,
        max_bookings_per_day: d.maxBookings,
      })),
      { onConflict: "weekday" },
    );
    if (error) return { ok: false, message: "Enregistrement impossible." };
  }
  if (closed.length) {
    const { error } = await supabase.from("availability_rules").delete().in("weekday", closed);
    if (error) return { ok: false, message: "Enregistrement impossible." };
  }
  await audit(admin.id, "availability.hours_updated", { days: parsed.data.days });
  updateTag(CACHE_TAGS.availability);
  return { ok: true, message: "Heures enregistrées. Le site public est à jour." };
}

export async function addBlackout(input: BlackoutInput): Promise<ActionResult<"date" | "reason">> {
  const admin = await requireAdmin();
  const parsed = blackoutSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Date invalide.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("blackout_dates")
    .insert({ date: parsed.data.date, reason: parsed.data.reason || null });
  if (error) {
    return {
      ok: false,
      message:
        error.code === "23505" ? "Cette date est déjà bloquée." : "Enregistrement impossible.",
    };
  }

  // Avertir s'il existe déjà des réservations ce jour-là (elles ne sont pas annulées).
  const { count } = await createAdminClient()
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("scheduled_date", parsed.data.date)
    .in("status", ["requested", "confirmed"]);
  await audit(admin.id, "availability.blackout_added", parsed.data);
  updateTag(CACHE_TAGS.availability);
  return {
    ok: true,
    message: count
      ? `Date bloquée. Attention : ${count} réservation(s) existent déjà ce jour-là ; reprogrammez-les ou annulez-les.`
      : "Date bloquée.",
  };
}

export async function removeBlackout(id: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Date invalide." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("blackout_dates").delete().eq("id", id);
  if (error) return { ok: false, message: "Suppression impossible." };
  await audit(admin.id, "availability.blackout_removed", { id });
  updateTag(CACHE_TAGS.availability);
  refresh();
  return { ok: true, message: "Date débloquée." };
}
