import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Page introuvable" };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="contenu" className="mx-auto w-full max-w-2xl flex-1 px-4 py-20 sm:px-6">
        <p className="text-primary text-7xl font-extrabold [font-stretch:70%]">404</p>
        <h1 className="text-ink mt-2 text-4xl font-extrabold">Cette page n&apos;existe pas</h1>
        <p className="text-muted-foreground mt-4 text-lg">
          Le lien est peut-être erroné ou la page a été déplacée.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/" className={cn(buttonVariants(), "h-12 px-6 text-base font-semibold")}>
            Retour à l&apos;accueil
          </Link>
          <Link
            href="/tarifs"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-12 px-6 text-base font-semibold",
            )}
          >
            Voir les tarifs
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
