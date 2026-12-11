import { ChevronDown } from "lucide-react";
import Link from "next/link";

import { CallToAction } from "@/components/call-to-action";
import { JsonLd } from "@/components/json-ld";
import { RateBoard } from "@/components/rate-board";
import { buttonVariants } from "@/components/ui/button";
import { getBookableServices, getOpeningHours, getPublicSettings } from "@/lib/data/public";
import { buildFaq } from "@/lib/faq";
import { localBusinessJsonLd } from "@/lib/seo";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const NEARBY = ["Trois-Rivières", "Bécancour", "Nicolet", "Shawinigan", "Louiseville", "Champlain"];

export default async function HomePage() {
  const [services, settings, hours] = await Promise.all([
    getBookableServices(),
    getPublicSettings(),
    getOpeningHours(),
  ]);
  const faq = buildFaq(settings);

  return (
    <>
      <JsonLd data={localBusinessJsonLd(hours)} />

      {/* Héros : promesse à gauche, tarifs affichés à droite */}
      <section className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 pb-16 sm:px-6 md:grid-cols-[1.1fr_1fr] md:items-center md:pt-16 md:pb-24">
        <div>
          <h1 className="text-ink text-5xl leading-[0.95] font-extrabold tracking-tight [font-stretch:70%] sm:text-6xl lg:text-7xl">
            Des bras en plus, à prix fixe.
          </h1>
          <p className="text-muted-foreground mt-5 max-w-prose text-lg">
            Déménagement, manutention et nettoyage à {siteConfig.city} et dans les environs. Tarifs
            affichés, prix connu d&apos;avance et payé en réservant.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/reserver"
              className={cn(buttonVariants(), "h-12 px-6 text-base font-semibold")}
            >
              Réserver en ligne
            </Link>
            <a
              href={siteConfig.phoneHref}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-12 px-6 text-base font-semibold",
              )}
            >
              Appeler le {siteConfig.phone}
            </a>
          </div>
        </div>
        <div id="services" className="scroll-mt-24">
          <RateBoard services={services} />
          <p className="text-muted-foreground mt-3 text-sm">
            <Link href="/tarifs" className="text-primary font-medium underline underline-offset-4">
              Voir tous les tarifs
            </Link>{" "}
            : travailleurs additionnels et minimums.
          </p>
        </div>
      </section>

      {/* Comment ça marche : vraie séquence, donc numérotée */}
      <section aria-labelledby="etapes" className="bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="etapes" className="text-ink text-4xl font-extrabold">
            Comment ça marche
          </h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3">
            <Step n={1} title="Réservez en ligne">
              Choisissez le service, la durée, la date et l&apos;heure, puis payez par carte. Aucun
              compte à créer.
            </Step>
            <Step n={2} title="Nous faisons le travail">
              Nous confirmons votre demande, puis l&apos;équipe se présente à l&apos;heure prévue.
            </Step>
            <Step n={3} title="Rien d'autre à payer">
              Le prix payé en réservant est final : aucun supplément à la fin du travail.
            </Step>
          </ol>
        </div>
      </section>

      {/* Zone desservie */}
      <section aria-labelledby="zone" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 id="zone" className="text-ink text-4xl font-extrabold">
          Zone desservie
        </h2>
        <p className="text-muted-foreground mt-4 max-w-prose text-lg">
          {siteConfig.serviceArea}. Par exemple :
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {NEARBY.map((city) => (
            <li key={city} className="text-ink rounded-full border px-3 py-1 text-sm font-medium">
              {city}
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground mt-4 text-sm">
          Votre adresse est un peu plus loin ?{" "}
          <Link href="/contact" className="text-primary font-medium underline underline-offset-4">
            Écrivez-nous
          </Link>
          .
        </p>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq" className="border-t">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 md:grid-cols-[1fr_2fr]">
          <h2 id="faq" className="text-ink text-4xl font-extrabold">
            Questions fréquentes
          </h2>
          {/* <details> natif : aucun JavaScript, accessible au clavier et aux lecteurs d'écran */}
          <div className="divide-y">
            {faq.map((item) => (
              <details key={item.question} className="group py-1">
                <summary className="text-ink hover:text-primary focus-visible:ring-ring/50 flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 text-base font-semibold outline-none focus-visible:ring-3 [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <p className="text-muted-foreground pb-4 text-base">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Témoignages : aucune section tant qu'il n'y a pas de vrais avis (MANUEL §7.1, §13) */}

      <CallToAction />
    </>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="border-primary border-t-4 pt-4">
      <span
        className="text-primary text-5xl font-extrabold [font-stretch:70%] tabular-nums"
        aria-hidden="true"
      >
        {n}
      </span>
      <h3 className="text-ink mt-2 text-xl font-bold">{title}</h3>
      <p className="text-muted-foreground mt-2">{children}</p>
    </li>
  );
}
