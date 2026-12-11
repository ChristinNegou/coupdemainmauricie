import { Phone } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { mainNav, siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

import { AccountLink } from "./account-link";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  return (
    <header className="bg-background/95 supports-backdrop-filter:bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
      <a
        href="#contenu"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2"
      >
        Aller au contenu
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="text-ink mr-auto text-lg leading-none font-extrabold tracking-tight [font-stretch:75%] sm:text-xl"
        >
          {siteConfig.name}
        </Link>

        <nav aria-label="Navigation principale" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="text-ink hover:bg-muted rounded-md px-3 py-2 text-sm font-medium"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <AccountLink className="hidden md:inline-flex" />
        {/* MANUEL §11 : bouton d'appel visible dans l'en-tête sur mobile */}
        <a
          href={siteConfig.phoneHref}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-10 gap-2 px-3 text-sm font-semibold",
          )}
        >
          <Phone aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">{siteConfig.phone}</span>
          <span className="sm:hidden">Appeler</span>
        </a>
        <Link
          href="/reserver"
          className={cn(buttonVariants(), "hidden h-10 px-4 text-sm font-semibold sm:inline-flex")}
        >
          Réserver
        </Link>
        {/* usePathname() : sous Suspense pour ne pas bloquer le rendu statique (Next 16) */}
        <Suspense fallback={<div className="size-10 md:hidden" aria-hidden="true" />}>
          <MobileNav />
        </Suspense>
      </div>
    </header>
  );
}
