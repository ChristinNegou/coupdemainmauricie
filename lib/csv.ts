/**
 * CSV pour Excel (Québec) : séparateur « ; », montants « 123,45 », BOM UTF-8.
 * Protection contre l'injection de formules (=, +, -, @ en début de cellule).
 */
export type CsvValue = string | number | null | undefined;

function cell(value: CsvValue): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: CsvValue[][]): string {
  return "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}

/** 12345 → « 123,45 » (sans symbole, pour les tableurs). Négatif accepté. */
export function centsForCsv(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.trunc(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}
