import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { AUTH_PATHS, safeNextPath } from "@/lib/auth-paths";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Proxy (ex-middleware) — MANUEL §7.4 :
 *  1. rafraîchit la session Supabase (cookies) ;
 *  2. /compte et /admin exigent une connexion ; /admin exige role = 'admin' ;
 *  3. un utilisateur connecté qui ouvre /connexion ou /inscription va à son compte.
 * ⚠️ Ce n'est qu'une première barrière : chaque page et chaque action serveur
 * revérifie l'autorisation côté serveur (lib/auth.ts).
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet)
            response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );

  // Vérifie le jeton (signature) et le rafraîchit si nécessaire.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub ?? null;
  const { pathname, search } = request.nextUrl;

  const redirectTo = (path: string, next?: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = next ? `?suivant=${encodeURIComponent(next)}` : "";
    const redirect = NextResponse.redirect(url);
    // Conserver les cookies de session rafraîchis.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  const isProtected =
    pathname === AUTH_PATHS.account ||
    pathname.startsWith(`${AUTH_PATHS.account}/`) ||
    pathname === AUTH_PATHS.admin ||
    pathname.startsWith(`${AUTH_PATHS.admin}/`);

  if (isProtected && !userId) {
    return redirectTo(AUTH_PATHS.signIn, pathname + search);
  }

  if (userId && (pathname === AUTH_PATHS.admin || pathname.startsWith(`${AUTH_PATHS.admin}/`))) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, deleted_at")
      .eq("id", userId)
      .maybeSingle();
    if (profile?.role !== "admin" || profile.deleted_at) {
      return redirectTo(AUTH_PATHS.account);
    }
  }

  if (userId && (pathname === AUTH_PATHS.signIn || pathname === AUTH_PATHS.signUp)) {
    const next = safeNextPath(request.nextUrl.searchParams.get("suivant"));
    const redirect = NextResponse.redirect(new URL(next, request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}

export const config = {
  // Seulement les routes qui lisent la session : les pages publiques restent statiques.
  matcher: [
    "/compte/:path*",
    "/admin/:path*",
    "/connexion",
    "/inscription",
    "/mot-de-passe-oublie",
    "/mot-de-passe/:path*",
    "/auth/:path*",
    "/reserver/:path*",
  ],
};
