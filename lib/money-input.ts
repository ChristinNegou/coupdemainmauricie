/**
 * Convertit un montant saisi par l'admin (« 120 », « 120,50 », « 1 234.5 ») en cents,
 * SANS passer par un nombre à virgule flottante (MANUEL §2.4). Renvoie null si invalide.
 */
export function parseMoneyToCents(input: string): number | null {
  const clean = input.replace(/[\s\u00a0$]/g, "").replace(",", ".");
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(clean);
  if (!match) return null;
  const dollars = Number(match[1]);
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  return dollars * 100 + cents;
}

/** Cents → texte modifiable dans un champ (« 120,50 »). */
export function centsToInput(cents: number): string {
  const dollars = Math.trunc(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(dollars) : `${dollars},${String(rest).padStart(2, "0")}`;
}
