import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

export function CallToAction() {
  return (
    <section aria-labelledby="cta" className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 id="cta" className="text-4xl font-extrabold">
            Prêt à réserver ?
          </h2>
          <p className="mt-2 text-white/85">Réservez en quelques minutes, ou appelez-nous.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/reserver"
            className={cn(
              buttonVariants({ variant: "secondary" }),
              "text-ink h-12 bg-white px-6 text-base font-semibold hover:bg-white/90",
            )}
          >
            Réserver en ligne
          </Link>
          <a
            href={siteConfig.phoneHref}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-12 border-white bg-transparent px-6 text-base font-semibold text-white hover:bg-white/10 hover:text-white",
            )}
          >
            {siteConfig.phone}
          </a>
        </div>
      </div>
    </section>
  );
}
