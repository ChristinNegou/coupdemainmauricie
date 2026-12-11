import { describe, expect, it } from "vitest";

import { centsForCsv, toCsv } from "@/lib/csv";

describe("toCsv", () => {
  it("échappe les séparateurs, guillemets et formules", () => {
    const csv = toCsv(
      ["a", "b"],
      [
        ["x;y", 'il a dit "oui"'],
        ["=SOMME(A1)", null],
      ],
    );
    expect(csv).toBe('\uFEFFa;b\r\n"x;y";"il a dit ""oui"""\r\n\'=SOMME(A1);\r\n');
  });
});

describe("centsForCsv", () => {
  it("formate les cents avec une virgule", () => {
    expect(centsForCsv(12345)).toBe("123,45");
    expect(centsForCsv(5)).toBe("0,05");
    expect(centsForCsv(-9000)).toBe("-90,00");
  });
});
