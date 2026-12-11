import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { addDays, todayInZone, type OpeningRule } from "@/lib/availability";
import { CACHE_TAGS } from "@/lib/data/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";

export type AvailabilityData = {
  rules: OpeningRule[];
  blackouts: string[];
  bookedCounts: Record<string, number>;
};

type Client = ReturnType<typeof createPublicClient>;

async function readRules(db: Client): Promise<OpeningRule[]> {
  const { data, error } = await db
    .from("availability_rules")
    .select("weekday, open_time, close_time, max_bookings_per_day")
    .order("weekday");
  if (error) throw new Error(`Lecture des heures d'ouverture impossible : ${error.message}`);
  return data.map((r) => ({
    weekday: r.weekday,
    openTime: r.open_time,
    closeTime: r.close_time,
    maxBookingsPerDay: r.max_bookings_per_day,
  }));
}

async function readBlackouts(db: Client, from: string, to: string): Promise<string[]> {
  const { data, error } = await db
    .from("blackout_dates")
    .select("date")
    .gte("date", from)
    .lte("date", to);
  if (error) throw new Error(`Lecture des dates bloquées impossible : ${error.message}`);
  return data.map((d) => d.date);
}

async function readBookedCounts(
  db: Client,
  from: string,
  to: string,
): Promise<Record<string, number>> {
  const { data, error } = await db.rpc("get_booked_counts", { p_from: from, p_to: to });
  if (error) throw new Error(`Lecture des disponibilités impossible : ${error.message}`);
  return Object.fromEntries(data.map((r) => [r.day, r.booked]));
}

async function getCachedRulesAndBlackouts(from: string, to: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.availability);
  const db = createPublicClient();
  const [rules, blackouts] = await Promise.all([readRules(db), readBlackouts(db, from, to)]);
  return { rules, blackouts };
}

/**
 * Données du calendrier (affichage). Les réservations par jour ne sont pas mises en
 * cache : elles changent à chaque réservation.
 */
export async function getCalendarAvailability(horizonDays: number): Promise<AvailabilityData> {
  const from = todayInZone(new Date());
  const to = addDays(from, Math.min(horizonDays, 120));
  const [{ rules, blackouts }, bookedCounts] = await Promise.all([
    getCachedRulesAndBlackouts(from, to),
    readBookedCounts(createPublicClient(), from, to),
  ]);
  return { rules, blackouts, bookedCounts };
}

/** Lecture fraîche (sans cache) pour la validation serveur d'une réservation. */
export async function getFreshAvailability(date: string): Promise<AvailabilityData> {
  const db = createAdminClient();
  const [rules, blackouts, bookedCounts] = await Promise.all([
    readRules(db),
    readBlackouts(db, date, date),
    readBookedCounts(db, date, date),
  ]);
  return { rules, blackouts, bookedCounts };
}
