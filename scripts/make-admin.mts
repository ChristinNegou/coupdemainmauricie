/**
 * Donne (ou retire) le rôle admin à un compte existant — MANUEL §7.4.
 *
 *   pnpm make-admin vous@exemple.com            → rôle admin
 *   pnpm make-admin vous@exemple.com --retirer  → redevient client
 *
 * Le compte doit déjà exister (inscription sur le site). Utilise la clé service role
 * lue dans .env.local (ou dans les variables d'environnement en production).
 */
import { createClient } from "@supabase/supabase-js";

const [email, flag] = process.argv.slice(2);
const demote = flag === "--retirer";

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  fail("Usage : pnpm make-admin <courriel> [--retirer]");
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  fail("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis (.env.local).");
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: profile, error } = await supabase
  .from("profiles")
  .select("id, role, full_name, deleted_at")
  .ilike("email", email.trim())
  .maybeSingle();

if (error) fail(`Lecture du profil impossible : ${error.message}`);
if (!profile) fail(`Aucun compte pour ${email}. Créez d'abord le compte sur /inscription.`);
if (profile.deleted_at) fail("Ce compte a été supprimé.");

const role = demote ? "client" : "admin";
if (profile.role === role) {
  console.log(`ℹ️  ${email} a déjà le rôle « ${role} ».`);
  process.exit(0);
}

const { error: updateError } = await supabase
  .from("profiles")
  .update({ role })
  .eq("id", profile.id);
if (updateError) fail(`Mise à jour impossible : ${updateError.message}`);

await supabase.from("audit_log").insert({
  actor_id: null,
  action: demote ? "admin_role_removed" : "admin_role_granted",
  entity: "profiles",
  entity_id: profile.id,
  payload: { email, via: "scripts/make-admin" },
});

console.log(`✅ ${profile.full_name ?? email} a maintenant le rôle « ${role} ».`);
