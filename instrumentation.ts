/**
 * Exécuté une seule fois au démarrage du serveur Next.js.
 * Valide les variables d'environnement : en cas d'erreur, le serveur refuse de démarrer (MANUEL §10).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./lib/env");
  }
}
