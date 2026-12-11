import { describe, expect, it } from "vitest";

import { centsToInput, parseMoneyToCents } from "@/lib/money-input";
import { percentToRate } from "@/lib/validation/admin";

describe("parseMoneyToCents", () => {
  it.each([
    ["120", 12000],
    ["120,5", 12050],
    ["120,05", 12005],
    ["1 234.50 $", 123450],
    ["0", 0],
    ["0,99", 99],
  ])("%s → %i", (input, cents) => expect(parseMoneyToCents(input)).toBe(cents));

  it.each(["", "abc", "-5", "1,234", "12.345", "1e3", "12345678"])("refuse « %s »", (input) =>
    expect(parseMoneyToCents(input)).toBeNull(),
  );
});

describe("centsToInput", () => {
  it("formate pour un champ", () => {
    expect(centsToInput(12000)).toBe("120");
    expect(centsToInput(12005)).toBe("120,05");
    expect(centsToInput(99)).toBe("0,99");
  });
});

describe("percentToRate", () => {
  it("convertit un pourcentage saisi en taux", () => {
    expect(percentToRate("5")).toBe(0.05);
    expect(percentToRate("9,975")).toBe(0.09975);
    expect(percentToRate("14.975")).toBe(0.14975);
  });
  it("refuse les saisies invalides", () => {
    expect(percentToRate("abc")).toBeNull();
    expect(percentToRate("9,9755")).toBeNull();
    expect(percentToRate("100")).toBeNull();
  });
});
