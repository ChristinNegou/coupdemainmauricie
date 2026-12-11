/** Résultat standard des actions serveur appelées par les formulaires. */
export type ActionResult<TFields extends string = string> =
  | { ok: true; message?: string }
  | { ok: false; message: string; fieldErrors?: Partial<Record<TFields, string[]>> };
