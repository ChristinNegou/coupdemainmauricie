"use client";

import { useEffect } from "react";

import { siteConfig } from "@/lib/site-config";

/**
 * Erreur sur la page de confirmation : le client vient peut-être de payer.
 * On le rassure (le paiement est enregistré par Stripe même si la page échoue)
 * plutôt que d'afficher la page d'erreur générale du site.
 */
export default function ReservationError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div>
      <h1 className="text-ink text-4xl font-extrabold">Confirmation en cours</h1>
      <p className="text-muted-foreground mt-4 text-lg">
        La page n&apos;a pas pu s&apos;afficher. Si vous venez de payer, votre paiement est bien
        traité : réactualisez la page dans quelques secondes pour voir votre numéro de réservation.
      </p>
      <p className="text-muted-foreground mt-4">
        Si le problème persiste, appelez-nous au{" "}
        <a href={siteConfig.phoneHref} className="text-primary font-medium underline">
          {siteConfig.phone}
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
        Réactualiser
      </button>
    </div>
  );
}
