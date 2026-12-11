import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { Tables } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Données publiques mises en cache (pages publiques statiques/ISR, MANUEL §11).
 * Étiquettes de cache : l'admin (phase 7) appellera revalidateTag()/updateTag()
 * après une modification pour rafraîchir le site immédiatement.
 */
export const CACHE_TAGS = {
  services: "services",
  settings: "settings",
  availability: "availability",
} as const;

export type Service = Tables<"services">;

export type PublicSettings = {
  businessName: string;
  gstNumber: string | null;
  qstNumber: string | null;
  gstRate: number;
  qstRate: number;
  taxesEnabled: boolean;
  rbqLicenseNumber: string | null;
  /** Plomberie activée ET numéro RBQ fourni (MANUEL §2.1). */
  plumbingAvailable: boolean;
  travelFeeCents: number;
  cancellationHours: number;
  minNoticeHours: number;
  bookingHorizonDays: number;
  privacyOfficerName: string | null;
  privacyOfficerEmail: string | null;
};

export type OpeningHours = { weekday: number; openTime: string; closeTime: string };

export const PLUMBING_SLUG = "plomberie";

export async function getPublicSettings(): Promise<PublicSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.settings);

  const { data, error } = await createPublicClient().from("public_settings").select("*").single();
  if (error) throw new Error(`Lecture des paramètres impossible : ${error.message}`);

  return {
    businessName: data.business_name ?? "",
    gstNumber: data.gst_number,
    qstNumber: data.qst_number,
    gstRate: Number(data.gst_rate ?? 0),
    qstRate: Number(data.qst_rate ?? 0),
    taxesEnabled: data.taxes_enabled === true,
    rbqLicenseNumber: data.rbq_license_number,
    plumbingAvailable: data.plumbing_available === true,
    travelFeeCents: data.travel_fee_cents ?? 0,
    cancellationHours: data.cancellation_hours ?? 48,
    minNoticeHours: data.min_notice_hours ?? 24,
    bookingHorizonDays: data.booking_horizon_days ?? 60,
    privacyOfficerName: data.privacy_officer_name,
    privacyOfficerEmail: data.privacy_officer_email,
  };
}

async function getActiveServicesUnfiltered(): Promise<Service[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.services);

  const { data, error } = await createPublicClient()
    .from("services")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw new Error(`Lecture des services impossible : ${error.message}`);
  return data;
}

/** Services réservables, sans la plomberie si elle n'est pas offerte (§2.1). */
export async function getBookableServices(): Promise<Service[]> {
  const [services, settings] = await Promise.all([
    getActiveServicesUnfiltered(),
    getPublicSettings(),
  ]);
  return services.filter((s) => s.slug !== PLUMBING_SLUG || settings.plumbingAvailable);
}

export async function getBookableService(slug: string): Promise<Service | null> {
  const services = await getBookableServices();
  return services.find((s) => s.slug === slug) ?? null;
}

export async function getOpeningHours(): Promise<OpeningHours[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.availability);

  const { data, error } = await createPublicClient()
    .from("availability_rules")
    .select("weekday, open_time, close_time")
    .order("weekday");
  if (error) throw new Error(`Lecture des heures d'ouverture impossible : ${error.message}`);
  return data.map((r) => ({ weekday: r.weekday, openTime: r.open_time, closeTime: r.close_time }));
}
