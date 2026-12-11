/** Formatage pour l'affichage (fr-CA). Les montants restent des cents entiers ailleurs. */

const currency = new Intl.NumberFormat("fr-CA", {
  style: "currency",
  currency: "CAD",
  minimumFractionDigits: 2,
});

const currencyRound = new Intl.NumberFormat("fr-CA", {
  style: "currency",
  currency: "CAD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** 12000 → « 120 $ » ; 12375 → « 123,75 $ ». */
export function formatCents(cents: number): string {
  return cents % 100 === 0 ? currencyRound.format(cents / 100) : currency.format(cents / 100);
}

/** 12375 → « 123,75 $ » (toujours deux décimales, pour les totaux). */
export function formatCentsExact(cents: number): string {
  return currency.format(cents / 100);
}

/** 135 → « 2 h 15 » ; 180 → « 3 h » ; 30 → « 30 min ». */
export function formatMinutes(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

/** 3 → « 3 h » ; 1.5 → « 1 h 30 ». */
export function formatHours(hours: number): string {
  return formatMinutes(Math.round(hours * 60));
}

/** "07:00:00" → « 7 h » ; "19:30:00" → « 19 h 30 ». */
export function formatTime(time: string): string {
  const [h, m] = time.split(":");
  const hour = Number(h);
  return m && m !== "00" ? `${hour} h ${m}` : `${hour} h`;
}

export const WEEKDAYS_FR = [
  "dimanche",
  "lundi",
  "mardi",
  "mercredi",
  "jeudi",
  "vendredi",
  "samedi",
] as const;

const percent = new Intl.NumberFormat("fr-CA", { style: "percent", maximumFractionDigits: 3 });

/** 0.09975 → « 9,975 % ». */
export function formatRate(rate: number): string {
  return percent.format(rate);
}

const longDate = new Intl.DateTimeFormat("fr-CA", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2027-01-12" → « mardi 12 janvier 2027 » (date civile, sans décalage de fuseau). */
export function formatLongDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return longDate.format(new Date(Date.UTC(y, m - 1, d)));
}
