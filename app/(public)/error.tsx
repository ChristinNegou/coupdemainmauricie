"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site-config";

export default function PublicError({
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
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
      <h1 className="text-ink text-4xl font-extrabold">Une erreur est survenue</h1>
      <p className="text-muted-foreground mt-4 text-lg">
        La page n&apos;a pas pu être chargée. Réessayez ; si le problème persiste, appelez le{" "}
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
      <Button onClick={() => retry()} className="mt-8 h-12 px-6 text-base font-semibold">
        Réessayer
      </Button>
    </div>
  );
}
