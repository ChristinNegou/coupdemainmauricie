import { existsSync, rmSync } from "node:fs";

import { adminDb, readState, STATE_FILE } from "./support";

/**
 * Supprime tout ce que le test a créé : réservations du client jetable (paiements,
 * factures + PDF, photos, historique), comptes, et remet les compteurs de numéros.
 */
export default async function globalTeardown() {
  if (!existsSync(STATE_FILE)) return;
  const state = readState();
  const db = adminDb();

  const { data: bookings } = await db
    .from("bookings")
    .select("id")
    .or(`client_id.eq.${state.client.id},contact_email.eq.${state.client.email}`);
  const ids = new Set([...(bookings ?? []).map((b) => b.id), ...(state.bookingIds ?? [])]);
  for (const id of ids) {
    const { data: inv } = await db
      .from("invoices")
      .select("pdf_path")
      .eq("booking_id", id)
      .maybeSingle();
    if (inv?.pdf_path) await db.storage.from("invoices").remove([inv.pdf_path]);
    const { data: photos } = await db
      .from("booking_photos")
      .select("storage_path")
      .eq("booking_id", id);
    if (photos?.length)
      await db.storage.from("booking-photos").remove(photos.map((p) => p.storage_path));
    await db.from("booking_photos").delete().eq("booking_id", id);
    await db.from("payments").delete().eq("booking_id", id);
    await db.from("invoices").delete().eq("booking_id", id);
    await db.from("audit_log").delete().eq("entity_id", id);
    const { error } = await db.from("bookings").delete().eq("id", id);
    if (error) console.error("Nettoyage réservation :", error.message);
  }
  for (const user of [state.client, state.admin]) {
    await db.from("audit_log").delete().eq("actor_id", user.id);
    await db.auth.admin.deleteUser(user.id);
  }

  const { data: now } = await db.from("document_counters").select("scope, year, last_value");
  for (const row of now ?? []) {
    const before = state.counters.find((c) => c.scope === row.scope && c.year === row.year);
    if (before) {
      await db
        .from("document_counters")
        .update({ last_value: before.last_value })
        .eq("scope", row.scope)
        .eq("year", row.year);
    } else {
      await db.from("document_counters").delete().eq("scope", row.scope).eq("year", row.year);
    }
  }
  rmSync(STATE_FILE);
}
