/** Chemins liés à l'authentification (partagés par le proxy, les pages et les actions). */
export const AUTH_PATHS = {
  signIn: "/connexion",
  signUp: "/inscription",
  forgotPassword: "/mot-de-passe-oublie",
  newPassword: "/mot-de-passe/nouveau",
  confirm: "/auth/confirm",
  account: "/compte",
  admin: "/admin",
} as const;

/**
 * N'accepte qu'un chemin interne (« /compte », « /reserver?x=1 ») pour éviter les
 * redirections ouvertes vers un autre site.
 */
export function safeNextPath(
  value: string | null | undefined,
  fallback: string = AUTH_PATHS.account,
) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}
