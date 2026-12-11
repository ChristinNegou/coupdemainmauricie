import { describe, expect, it } from "vitest";

import { buildIcs } from "@/lib/ics";

const base = {
  uid: "abc@coupdemainmauricie.ca",
  start: new Date("2027-01-12T14:00:00Z"),
  end: new Date("2027-01-12T16:30:00Z"),
  summary: "Déménagement, Coup de Main Mauricie",
  organizerName: "Coup de Main Mauricie",
  organizerEmail: "info@coupdemainmauricie.ca",
  now: new Date("2026-12-10T12:00:00Z"),
};

describe("buildIcs", () => {
  it("produit un événement valide en UTC avec fins de ligne CRLF", () => {
    const ics = buildIcs({ ...base, location: "1 rue A, Trois-Rivières" });
    expect(ics).toContain("DTSTART:20270112T140000Z\r\n");
    expect(ics).toContain("DTEND:20270112T163000Z\r\n");
    expect(ics).toContain("DTSTAMP:20261210T120000Z\r\n");
    expect(ics).toContain("LOCATION:1 rue A\\, Trois-Rivières\r\n");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("échappe les caractères spéciaux et les retours de ligne", () => {
    const ics = buildIcs({ ...base, description: "Ligne 1\nPrix ; 90 $" });
    expect(ics).toContain("DESCRIPTION:Ligne 1\\nPrix \; 90 $");
  });

  it("plie les lignes trop longues à 75 octets", () => {
    const ics = buildIcs({ ...base, description: "é".repeat(100) });
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain(`DESCRIPTION:${"é".repeat(100)}`);
  });

  it("indique la séquence pour remplacer un événement reprogrammé", () => {
    expect(buildIcs({ ...base, sequence: 2 })).toContain("SEQUENCE:2\r\n");
  });
});
