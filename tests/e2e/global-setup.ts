import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";

import { adminDb, STATE_FILE, type E2EState } from "./support";

/** Crée un client et un admin jetables (supprimés par global-teardown). */
export default async function globalSetup() {
  const db = adminDb();
  const stamp = Date.now();
  const make = async (kind: "client" | "admin") => {
    const email = `e2e-${kind}-${stamp}@example.com`;
    const password = `E2e-${randomUUID()}`;
    const { data, error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: kind === "client" ? "Camille Test" : "Admin Test" },
    });
    if (error || !data.user) throw new Error(`Création ${kind} : ${error?.message}`);
    await db
      .from("profiles")
      .update({
        full_name: kind === "client" ? "Camille Test" : "Admin Test",
        phone: "819-555-0199",
        ...(kind === "admin" ? { role: "admin" as const } : {}),
      })
      .eq("id", data.user.id);
    return { id: data.user.id, email, password };
  };
  const { data: counters } = await db.from("document_counters").select("scope, year, last_value");
  const state: E2EState = {
    client: await make("client"),
    admin: await make("admin"),
    counters: counters ?? [],
  };
  writeFileSync(STATE_FILE, JSON.stringify(state));
}
