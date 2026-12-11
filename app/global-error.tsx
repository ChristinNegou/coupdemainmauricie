"use client";

import "./globals.css";

// Remplace la mise en page racine en cas d'erreur grave (page 500).
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="fr-CA">
      <body className="flex min-h-screen items-center justify-center p-6 font-sans">
        <title>Erreur — Coup de Main Mauricie</title>
        <main className="max-w-lg">
          <h1 className="text-ink text-4xl font-extrabold">
            Le site est momentanément indisponible
          </h1>
          <p className="text-muted-foreground mt-4 text-lg">
            Réessayez dans quelques instants, ou appelez le{" "}
            <a href="tel:+14388993164" className="text-primary font-medium underline">
              438-899-3164
            </a>
            .
          </p>
          {error.digest ? (
            <p className="text-muted-foreground mt-2 text-sm">
              Référence de l&apos;erreur : {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => retry()}
            className="bg-primary text-primary-foreground mt-8 h-12 rounded-lg px-6 text-base font-semibold"
          >
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
