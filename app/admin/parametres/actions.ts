"use server";

import { updateTag } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth";
import { CACHE_TAGS } from "@/lib/data/public";
import { parseMoneyToCents } from "@/lib/money-input";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { percentToRate, settingsSchema, type SettingsInput } from "@/lib/validation/admin";

export async function saveSettings(
  input: SettingsInput,
): Promise<ActionResult<keyof SettingsInput>> {
  const admin = await requireAdmin();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Vérifiez les champs en rouge.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  const v = parsed.data;
  const values = {
    business_name: v.businessName,
    taxes_enabled: v.taxesEnabled,
    gst_number: v.gstNumber || null,
    qst_number: v.qstNumber || null,
    gst_rate: percentToRate(v.gstRate)!,
    qst_rate: percentToRate(v.qstRate)!,
    plumbing_enabled: v.plumbingEnabled,
    rbq_license_number: v.rbqLicenseNumber || null,
    travel_fee_cents: parseMoneyToCents(v.travelFee)!,
    cancellation_hours: v.cancellationHours,
    min_notice_hours: v.minNoticeHours,
    booking_horizon_days: v.bookingHorizonDays,
    privacy_officer_name: v.privacyOfficerName || null,
    privacy_officer_email: v.privacyOfficerEmail || null,
  };

  const supabase = await createServerSupabase(); // RLS « settings: modification admin »
  const { data, error } = await supabase
    .from("settings")
    .update(values)
    .eq("singleton", true)
    .select("id");
  if (error || !data?.length) {
    console.error("[admin/parametres]", error);
    return { ok: false, message: "Enregistrement impossible." };
  }
  await createAdminClient().from("audit_log").insert({
    actor_id: admin.id,
    action: "settings.updated",
    entity: "settings",
    payload: values,
  });
  updateTag(CACHE_TAGS.settings);
  updateTag(CACHE_TAGS.services); // la plomberie peut apparaître ou disparaître
  return { ok: true, message: "Paramètres enregistrés. Le site public est à jour." };
}
