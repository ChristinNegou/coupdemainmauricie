import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { AUTH_PATHS, safeNextPath } from "@/lib/auth-paths";
import { createServerSupabase } from "@/lib/supabase/server";

const OTP_TYPES: EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

/**
 * Atterrissage des liens envoyés par courriel (activation, lien magique, mot de passe).
 * Gère les deux formats de Supabase :
 *   - ?code=…                       (PKCE, gabarits par défaut)
 *   - ?token_hash=…&type=…          (gabarits personnalisés, recommandé — phase 10)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNextPath(searchParams.get("suivant"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createServerSupabase();
  let ok = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
    if (error) console.error("[auth/confirm] code:", error.code, error.message);
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
    if (error) console.error("[auth/confirm] otp:", error.code, error.message);
  }

  if (ok) return NextResponse.redirect(new URL(next, request.url));

  const failure = new URL(AUTH_PATHS.signIn, request.url);
  failure.searchParams.set("erreur", "lien");
  return NextResponse.redirect(failure);
}
