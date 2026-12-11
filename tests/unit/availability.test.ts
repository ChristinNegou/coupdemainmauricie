import { describe, expect, it } from "vitest";

import {
  addDays,
  getDayStatus,
  getTimeSlots,
  isIsoDate,
  todayInZone,
  validateRequestedSlot,
  weekdayOf,
  zonedToUtc,
  type AvailabilityContext,
  type OpeningRule,
} from "@/lib/availability";

// Lundi-samedi 7 h-19 h, dimanche fermé, 4 réservations par jour (seed)
const RULES: OpeningRule[] = [1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  openTime: "07:00:00",
  closeTime: "19:00:00",
  maxBookingsPerDay: 4,
}));

// Lundi 4 janvier 2027, 10 h à Trois-Rivières (HNE = UTC−5)
const NOW = new Date("2027-01-04T15:00:00Z");

function ctx(overrides: Partial<AvailabilityContext> = {}): AvailabilityContext {
  return {
    now: NOW,
    rules: RULES,
    blackouts: new Set(),
    bookedCounts: new Map(),
    minNoticeHours: 24,
    horizonDays: 60,
    estimatedHours: 3,
    ...overrides,
  };
}

describe("dates", () => {
  it("donne la date locale de Trois-Rivières, pas celle d'UTC", () => {
    // 4 janvier 23 h 30 locale = 5 janvier 4 h 30 UTC
    expect(todayInZone(new Date("2027-01-05T04:30:00Z"))).toBe("2027-01-04");
  });

  it("additionne des jours et calcule le jour de la semaine", () => {
    expect(addDays("2027-01-30", 3)).toBe("2027-02-02");
    expect(weekdayOf("2027-01-04")).toBe(1); // lundi
    expect(weekdayOf("2027-01-10")).toBe(0); // dimanche
  });

  it("gère le passage à l'heure d'été", () => {
    expect(zonedToUtc("2027-01-05", "07:00").toISOString()).toBe("2027-01-05T12:00:00.000Z");
    expect(zonedToUtc("2027-03-15", "07:00").toISOString()).toBe("2027-03-15T11:00:00.000Z");
  });

  it("rejette les dates impossibles", () => {
    expect(isIsoDate("2027-02-28")).toBe(true);
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("05/01/2027")).toBe(false);
  });
});

describe("plages horaires", () => {
  it("propose des plages de 30 min qui finissent avant la fermeture, après le délai minimum", () => {
    // Mardi : délai de 24 h → pas avant 10 h ; 3 h de travail → dernier début 16 h
    const slots = getTimeSlots("2027-01-05", ctx());
    expect(slots[0]).toBe("10:00");
    expect(slots.at(-1)).toBe("16:00");
    expect(slots).toHaveLength(13);
  });

  it("commence à l'ouverture quand le délai est largement respecté", () => {
    expect(getTimeSlots("2027-01-06", ctx())[0]).toBe("07:00");
  });

  it("n'offre rien si le travail estimé dépasse la journée", () => {
    expect(getTimeSlots("2027-01-06", ctx({ estimatedHours: 12.5 }))).toEqual([]);
  });
});

describe("statut des jours", () => {
  it("classe chaque jour", () => {
    const c = ctx({
      blackouts: new Set(["2027-01-07"]),
      bookedCounts: new Map([["2027-01-08", 4]]),
    });
    expect(getDayStatus("2027-01-03", c)).toBe("past");
    expect(getDayStatus("2027-01-04", c)).toBe("too_soon"); // aujourd'hui, délai de 24 h
    expect(getDayStatus("2027-01-05", c)).toBe("available");
    expect(getDayStatus("2027-01-07", c)).toBe("blackout");
    expect(getDayStatus("2027-01-08", c)).toBe("full");
    expect(getDayStatus("2027-01-10", c)).toBe("closed"); // dimanche
    expect(getDayStatus("2027-03-06", c)).toBe("too_far"); // > 60 jours
  });

  it("garde un jour ouvert tant que la capacité n'est pas atteinte", () => {
    expect(getDayStatus("2027-01-08", ctx({ bookedCounts: new Map([["2027-01-08", 3]]) }))).toBe(
      "available",
    );
  });
});

describe("validation serveur du créneau", () => {
  it("accepte un créneau valide", () => {
    expect(validateRequestedSlot("2027-01-05", "10:00", ctx())).toBeNull();
  });

  it("refuse un créneau trop tôt, hors grille ou un jour fermé", () => {
    expect(validateRequestedSlot("2027-01-05", "09:30", ctx())).toMatch(/heure/);
    expect(validateRequestedSlot("2027-01-05", "10:15", ctx())).toMatch(/heure/);
    expect(validateRequestedSlot("2027-01-10", "10:00", ctx())).toMatch(/fermé/);
    expect(validateRequestedSlot("2027-02-30", "10:00", ctx())).toMatch(/invalide/);
  });
});
