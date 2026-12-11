"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";

import { validateRequestedSlot } from "@/lib/availability";
import { getCurrentUser } from "@/lib/auth";
import { transitionBooking } from "@/lib/booking-transitions";
import { getFreshAvailability } from "@/lib/data/availability";
import { PLUMBING_SLUG } from "@/lib/data/public";
import { createBookingCheckout, ensureStripeCustomer } from "@/lib/payments/checkout";
import { computeEstimate, rateSnapshotFromService } from "@/lib/pricing";
import { checkRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildBookingSchema, formatAccessNotes, type BookingInput } from "@/lib/validation/booking";

export type UploadTarget = { path: string; token: string };

export type CreateBookingResult =
  | { ok: true; bookingId: string; checkoutUrl: string; uploads: UploadTarget[] }
  | {
      ok: false;
      message: string;
      fieldErrors?: Partial<Record<keyof BookingInput, string[]>>;
      /** Étape du formulaire à rouvrir pour corriger. */
      step?: "date";
    };

const PHOTO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

/**
 * Crée la réservation (pending_payment) et la session Stripe du prix COMPLET.
 * Compte facultatif : sans connexion, les coordonnées saisies suffisent.
 * AUCUN montant ne vient du navigateur : tout est recalculé ici depuis la base (MANUEL §2.4).
 */
export async function createBooking(input: BookingInput): Promise<CreateBookingResult> {
  const user = await getCurrentUser(); // null = réservation sans compte

  if (!(await checkRateLimit("booking", { limit: 10, windowSeconds: 3600 }))) {
    return {
      ok: false,
      message: "Trop de tentatives de réservation. Réessayez dans une heure ou appelez-nous.",
    };
  }

  const db = createAdminClient();

  // Service et paramètres lus FRAIS en base (pas de cache) — règle §2.1 incluse.
  const [{ data: service }, { data: settings }] = await Promise.all([
    db
      .from("services")
      .select("*")
      .eq("slug", String(input?.serviceSlug ?? ""))
      .eq("is_active", true)
      .maybeSingle(),
    db.from("settings").select("*").eq("singleton", true).single(),
  ]);
  if (!settings)
    return { ok: false, message: "Réservation momentanément indisponible. Appelez-nous." };
  const plumbingAvailable = settings.plumbing_enabled && !!settings.rbq_license_number?.trim();
  const bookable =
    service && (service.slug !== PLUMBING_SLUG || plumbingAvailable) ? service : null;

  const parsed = buildBookingSchema(
    bookable
      ? {
          slug: bookable.slug,
          minHours: Number(bookable.min_hours),
          maxWorkers: bookable.max_workers,
          requiresTwoAddresses: bookable.requires_two_addresses,
        }
      : null,
  ).safeParse(input);
  if (!parsed.success || !bookable) {
    return {
      ok: false,
      message: "Certains renseignements sont invalides. Vérifiez les étapes précédentes.",
      fieldErrors: parsed.success ? undefined : z.flattenError(parsed.error).fieldErrors,
    };
  }
  const v = parsed.data;

  // Créneau : revalidé avec des données fraîches (capacité revérifiée atomiquement en base).
  const availability = await getFreshAvailability(v.date);
  const slotError = validateRequestedSlot(v.date, v.startTime, {
    now: new Date(),
    rules: availability.rules,
    blackouts: new Set(availability.blackouts),
    bookedCounts: new Map(Object.entries(availability.bookedCounts)),
    minNoticeHours: settings.min_notice_hours,
    horizonDays: settings.booking_horizon_days,
    estimatedHours: v.estimatedHours,
  });
  if (slotError) return { ok: false, message: slotError, step: "date" };

  // Prix calculés ici, à partir de la base.
  const rates = rateSnapshotFromService(bookable);
  const estimate = computeEstimate({
    estimatedHours: v.estimatedHours,
    workers: v.workers,
    rates,
    travelFeeCents: settings.travel_fee_cents,
    tax: {
      taxesEnabled: settings.taxes_enabled,
      gstRate: Number(settings.gst_rate),
      qstRate: Number(settings.qst_rate),
    },
  });
  const rateSnapshot = {
    ...rates,
    serviceSlug: bookable.slug,
    serviceName: bookable.name_fr,
    travelFeeCents: settings.travel_fee_cents,
    taxesEnabled: settings.taxes_enabled,
    gstRate: Number(settings.gst_rate),
    qstRate: Number(settings.qst_rate),
    capturedAt: new Date().toISOString(),
  };

  const { data: created, error: createError } = await db.rpc("create_pending_booking", {
    p_client_id: user?.id ?? (null as unknown as string), // NULL accepté par la fonction
    p_contact_name: v.contactName,
    p_contact_email: v.contactEmail,
    p_contact_phone: v.contactPhone,
    p_service_id: bookable.id,
    p_scheduled_date: v.date,
    p_start_time: v.startTime,
    p_estimated_hours: v.estimatedHours,
    p_workers: v.workers,
    p_address_from: v.addressFrom,
    p_address_to: v.addressTo,
    p_city: v.city,
    p_postal_code: v.postalCode.replace(/^(\w{3}) ?(\w{3})$/, "$1 $2"),
    p_access_notes: formatAccessNotes(v) ?? "",
    p_description: v.description,
    p_price_cents: estimate.totalCents,
    p_late_cancel_fee_cents: bookable.late_cancel_fee_cents,
    p_rate_snapshot: rateSnapshot,
  });
  if (createError) {
    if (createError.message.includes("day_full")) {
      return {
        ok: false,
        message: "Cette journée vient d'être complétée. Choisissez une autre date.",
        step: "date",
      };
    }
    if (createError.message.includes("date_unavailable")) {
      return {
        ok: false,
        message: "Cette date n'est plus disponible. Choisissez une autre date.",
        step: "date",
      };
    }
    console.error("[reserver] création impossible :", createError.message);
    return {
      ok: false,
      message: "La réservation n'a pas pu être créée. Réessayez ou appelez-nous.",
    };
  }
  const booking = created[0];

  let checkoutUrl: string;
  try {
    const customerId = user ? await ensureStripeCustomer(user) : null;
    checkoutUrl = await createBookingCheckout({
      bookingId: booking.id,
      bookingNumber: booking.booking_number,
      serviceName: bookable.name_fr,
      description: `${v.date} à ${v.startTime} — ${v.workers} travailleur${v.workers > 1 ? "s" : ""}, ${String(v.estimatedHours).replace(".", ",")} h`,
      amountCents: estimate.totalCents,
      customerId,
      email: v.contactEmail,
    });
  } catch (error) {
    console.error("[reserver] Stripe :", error);
    await db.from("audit_log").insert({
      actor_id: user?.id ?? null,
      action: "payment.checkout_error",
      entity: "bookings",
      entity_id: booking.id,
      payload: { message: String(error) },
    });
    // Libère immédiatement la place réservée (sinon bloquée 30 min).
    await transitionBooking(booking.id, "expired", { kind: "system" }).catch(() => {});
    return {
      ok: false,
      message: "Le paiement n'a pas pu être préparé. Réessayez dans quelques instants.",
    };
  }

  // URL d'envoi signées : les photos vont directement dans le bucket privé.
  const uploads: UploadTarget[] = [];
  for (const photo of v.photos) {
    const path = `${booking.id}/${randomUUID()}.${PHOTO_EXT[photo.type]}`;
    const { data, error } = await db.storage.from("booking-photos").createSignedUploadUrl(path);
    if (!error && data) uploads.push({ path: data.path, token: data.token });
  }

  return { ok: true, bookingId: booking.id, checkoutUrl, uploads };
}

/**
 * Enregistre les photos réellement envoyées. Fonctionne aussi sans compte : seuls les
 * fichiers présents dans le dossier de la réservation (donc envoyés avec les URL signées
 * remises à la création) sont acceptés, et seulement tant que le paiement est en attente.
 */
export async function attachBookingPhotos(
  bookingId: string,
  paths: string[],
): Promise<{ ok: boolean }> {
  if (!z.uuid().safeParse(bookingId).success || !Array.isArray(paths)) return { ok: false };

  const db = createAdminClient();
  const { data: booking } = await db
    .from("bookings")
    .select("id, status")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking || booking.status !== "pending_payment") return { ok: false };

  const valid = paths.filter(
    (p) =>
      /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|heic|heif)$/.test(p) &&
      p.startsWith(`${bookingId}/`),
  );
  const { data: objects } = await db.storage.from("booking-photos").list(bookingId);
  const existing = new Set((objects ?? []).map((o) => `${bookingId}/${o.name}`));
  const rows = valid
    .filter((p) => existing.has(p))
    .slice(0, 5)
    .map((storage_path) => ({ booking_id: bookingId, storage_path }));
  if (!rows.length) return { ok: true };

  const { error } = await db
    .from("booking_photos")
    .upsert(rows, { onConflict: "storage_path", ignoreDuplicates: true });
  return { ok: !error };
}
