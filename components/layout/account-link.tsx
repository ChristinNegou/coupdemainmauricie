"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Affiche « Mon compte » si un cookie de session Supabase est présent, sinon « Connexion ».
 * Simple indice d'affichage (lu dans le navigateur) : les pages publiques restent
 * statiques. L'accès réel est toujours vérifié côté serveur.
 */
function hasSessionCookie() {
  return /(?:^|;\s*)sb-[^=]+-auth-token(?:\.0)?=/.test(document.cookie);
}

export function AccountLink({ className }: { className?: string }) {
  const signedIn = useSyncExternalStore(
    () => () => {},
    hasSessionCookie,
    () => false,
  );
  return (
    <Link
      href={signedIn ? "/compte" : "/connexion"}
      className={cn(
        buttonVariants({ variant: "ghost" }),
        "h-10 gap-2 px-3 text-sm font-medium",
        className,
      )}
    >
      <UserRound aria-hidden="true" />
      {signedIn ? "Mon compte" : "Connexion"}
    </Link>
  );
}
