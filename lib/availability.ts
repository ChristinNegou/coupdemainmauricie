/**
 * Disponibilités (MANUEL §7.2, étape 4) — fonctions PURES, fuseau America/Toronto.
 * Utilisées par le calendrier (affichage) ET par le serveur (validation finale).
 */
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const BUSINESS_TZ = "America/Toronto";
export const SLOT_STEP_MINUTES = 30;

export type OpeningRule = {
  weekday: number; // 0 = dimanche … 6 = samedi
  openTime: string; // "07:00" ou "07:00:00"
  closeTime: string;
  maxBookingsPerDay: number;
};

export type DayStatus =
  "available" | "past" | "too_far" | "closed" | "blackout" | "full" | "too_soon";

export type AvailabilityContext = {
  now: Date;
  rules: readonly OpeningRule[];
  /** Dates bloquées « AAAA-MM-JJ ». */
  blackouts: ReadonlySet<string>;
  /** Réservations comptées par date « AAAA-MM-JJ ». */
  bookedCounts: ReadonlyMap<string, number>;
  minNoticeHours: number;
  horizonDays: number;
  /** Durée estimée du travail : le créneau doit se terminer avant la fermeture. */
  estimatedHours: number;
};

// -----------------------------------------------------------------------------
// Dates « AAAA-MM-JJ » (sans fuseau) et heures « HH:mm »
// -----------------------------------------------------------------------------

/** Date du jour à Trois-Rivières. */
export function todayInZone(now: Date): string {
  return formatInTimeZone(now, BUSINESS_TZ, "yyyy-MM-dd");
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Instant réel (UTC) correspondant à une date et une heure locales de Trois-Rivières. */
export function zonedToUtc(date: string, time: string): Date {
  return fromZonedTime(`${date}T${time.slice(0, 5)}:00`, BUSINESS_TZ);
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return addDays(value, 0) === value; // rejette 2027-02-30
}

// -----------------------------------------------------------------------------
// Créneaux et jours
// -----------------------------------------------------------------------------

/**
 * Heures de début possibles (pas de 30 min) : dans les heures d'ouverture, le travail
 * estimé doit finir avant la fermeture, et le début doit respecter le délai minimum.
 */
export function getTimeSlots(date: string, ctx: AvailabilityContext): string[] {
  const rule = ctx.rules.find((r) => r.weekday === weekdayOf(date));
  if (!rule) return [];

  const open = timeToMinutes(rule.openTime);
  const close = timeToMinutes(rule.closeTime);
  const duration = Math.round(ctx.estimatedHours * 60);
  const earliest = ctx.now.getTime() + ctx.minNoticeHours * 3_600_000;

  const slots: string[] = [];
  for (let start = open; start + duration <= close; start += SLOT_STEP_MINUTES) {
    const time = minutesToTime(start);
    if (zonedToUtc(date, time).getTime() >= earliest) slots.push(time);
  }
  return slots;
}

export function getDayStatus(date: string, ctx: AvailabilityContext): DayStatus {
  const today = todayInZone(ctx.now);
  if (date < today) return "past";
  if (date > addDays(today, ctx.horizonDays)) return "too_far";

  const rule = ctx.rules.find((r) => r.weekday === weekdayOf(date));
  if (!rule) return "closed";
  if (ctx.blackouts.has(date)) return "blackout";
  if ((ctx.bookedCounts.get(date) ?? 0) >= rule.maxBookingsPerDay) return "full";
  if (getTimeSlots(date, ctx).length === 0) return "too_soon";
  return "available";
}

export const DAY_STATUS_LABELS: Record<Exclude<DayStatus, "available">, string> = {
  past: "date passée",
  too_far: "trop loin dans le temps",
  closed: "fermé",
  blackout: "non disponible",
  full: "complet",
  too_soon: "plus de plage disponible",
};

/**
 * Validation serveur d'un créneau demandé. Retourne null si valide, sinon un message.
 * (La capacité est revérifiée de façon atomique en base au moment de l'insertion.)
 */
export function validateRequestedSlot(
  date: string,
  time: string,
  ctx: AvailabilityContext,
): string | null {
  if (!isIsoDate(date) || !/^\d{2}:\d{2}$/.test(time)) return "Date ou heure invalide.";
  const status = getDayStatus(date, ctx);
  if (status !== "available")
    return `Cette date n'est pas disponible (${DAY_STATUS_LABELS[status]}).`;
  if (!getTimeSlots(date, ctx).includes(time)) return "Cette heure n'est pas disponible.";
  return null;
}
