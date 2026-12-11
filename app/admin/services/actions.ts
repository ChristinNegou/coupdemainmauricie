"use server";

import { updateTag } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth";
import { CACHE_TAGS } from "@/lib/data/public";
import { parseMoneyToCents } from "@/lib/money-input";
import { serviceSchema, type ServiceInput } from "@/lib/validation/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";

/** Modification d'un service. Les prix saisis sont convertis en cents ici (jamais de float). */
export async function updateService(
  input: ServiceInput,
): Promise<ActionResult<keyof ServiceInput>> {
  const admin = await requireAdmin();
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Vérifiez les champs en rouge.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  const v = parsed.data;
  const values = {
    name_fr: v.nameFr,
    description_fr: v.descriptionFr,
    base_rate_cents: parseMoneyToCents(v.baseRate)!,
    extra_worker_rate_cents: parseMoneyToCents(v.extraWorkerRate)!,
    late_cancel_fee_cents: parseMoneyToCents(v.lateCancelFee)!,
    included_workers: v.includedWorkers,
    max_workers: v.maxWorkers,
    min_hours: v.minHours,
    sort_order: v.sortOrder,
    is_active: v.isActive,
  };

  // Session de l'admin : la politique RLS « modification admin » s'applique en plus.
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("services")
    .update(values)
    .eq("id", v.id)
    .select("id");
  if (error || !data?.length) {
    console.error("[admin/services]", error);
    return { ok: false, message: "Enregistrement impossible." };
  }
  await createAdminClient().from("audit_log").insert({
    actor_id: admin.id,
    action: "service.updated",
    entity: "services",
    entity_id: v.id,
    payload: values,
  });
  updateTag(CACHE_TAGS.services);
  return { ok: true, message: "Service enregistré. Le site public est à jour." };
}
