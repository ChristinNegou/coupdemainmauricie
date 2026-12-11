import { Check } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EstimateCalculator } from "@/components/booking/estimate-calculator";
import { CallToAction } from "@/components/call-to-action";
import { JsonLd } from "@/components/json-ld";
import { getBookableService, getBookableServices, getPublicSettings } from "@/lib/data/public";
import { formatCents, formatHours } from "@/lib/format";
import { rateSnapshotFromService } from "@/lib/pricing";
import { serviceJsonLd } from "@/lib/seo";
import { getServiceContent } from "@/lib/service-content";

export async function generateStaticParams() {
  const services = await getBookableServices();
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/services/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const service = await getBookableService(slug);
  if (!service) return {};
  const content = getServiceContent(slug);
  const title = content?.seoTitle ?? service.name_fr;
  const description = `${content?.intro ?? service.description_fr} À partir de ${formatCents(service.base_rate_cents)} de l'heure, minimum ${formatHours(Number(service.min_hours))}.`;
  return {
    title,
    description,
    alternates: { canonical: `/services/${slug}` },
    openGraph: { title, description, url: `/services/${slug}` },
  };
}

/**
 * Le paramètre d'URL est lu sous <Suspense> : le gabarit (en-tête, pied de page) reste
 * partagé entre les liens et la navigation est instantanée (Next 16). Les pages des
 * services sont quand même entièrement pré-générées (generateStaticParams).
 */
export default function ServicePage({ params }: PageProps<"/services/[slug]">) {
  return (
    <Suspense fallback={<ServiceSkeleton />}>
      <ServiceContent params={params} />
    </Suspense>
  );
}

function ServiceSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16" aria-busy="true">
      <div className="bg-muted h-14 w-2/3 animate-pulse rounded-lg" />
      <div className="bg-muted mt-6 h-24 max-w-prose animate-pulse rounded-lg" />
    </div>
  );
}

async function ServiceContent({ params }: { params: PageProps<"/services/[slug]">["params"] }) {
  const { slug } = await params;
  const [service, settings] = await Promise.all([getBookableService(slug), getPublicSettings()]);
  // Plomberie inactive (§2.1) ou service inconnu → 404
  if (!service) notFound();

  const content = getServiceContent(slug);
  const rates = rateSnapshotFromService(service);
  const intro = content?.intro ?? service.description_fr;

  return (
    <>
      <JsonLd data={serviceJsonLd(service, intro)} />
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-12 sm:px-6 md:grid-cols-[1fr_1fr] md:py-16 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%] sm:text-6xl">
            {content?.seoTitle ?? service.name_fr}
          </h1>
          <p className="text-muted-foreground mt-5 max-w-prose text-lg">{intro}</p>

          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-[var(--border)] sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-4">
            <Fact label="Taux horaire">{formatCents(service.base_rate_cents)}</Fact>
            <Fact label="Minimum">{formatHours(Number(service.min_hours))}</Fact>
            <Fact label="Inclus">{`${service.included_workers} travailleur${service.included_workers > 1 ? "s" : ""}`}</Fact>
            {service.max_workers > service.included_workers ? (
              <Fact label="Travailleur de plus">{`+${formatCents(service.extra_worker_rate_cents)}/h`}</Fact>
            ) : (
              <Fact label="Tranches">{`${service.increment_minutes} min`}</Fact>
            )}
          </dl>

          {content ? (
            <div className="mt-10 grid gap-8 sm:grid-cols-2">
              <div>
                <h2 className="text-ink text-2xl font-extrabold">Ce qui est inclus</h2>
                <ul className="mt-3 space-y-2">
                  {content.included.map((item) => (
                    <li key={item} className="flex gap-2">
                      <Check aria-hidden="true" className="text-primary mt-0.5 size-5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="text-ink text-2xl font-extrabold">Exemples de travaux</h2>
                <ul className="text-muted-foreground mt-3 list-disc space-y-2 pl-5">
                  {content.examples.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          <div className="text-muted-foreground mt-10 max-w-prose space-y-2 text-sm">
            <h2 className="text-ink text-base font-bold">Prix et paiement</h2>
            <p>
              Prix fixe selon la durée (minimum de {formatHours(Number(service.min_hours))}, par
              tranches de 30 minutes) et le nombre de travailleurs choisis. Il est payé en entier à
              la réservation : aucun supplément à la fin du travail.
            </p>
            {service.slug === "plomberie" && settings.rbqLicenseNumber ? (
              <p className="text-ink font-medium">Licence RBQ : {settings.rbqLicenseNumber}</p>
            ) : null}
          </div>
        </div>

        <div className="md:sticky md:top-24 md:self-start">
          <EstimateCalculator
            slug={service.slug}
            rates={rates}
            maxWorkers={service.max_workers}
            tax={{
              taxesEnabled: settings.taxesEnabled,
              gstRate: settings.gstRate,
              qstRate: settings.qstRate,
            }}
            travelFeeCents={settings.travelFeeCents}
          />
        </div>
      </div>
      <CallToAction />
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="bg-background p-4">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-ink mt-1 text-2xl font-extrabold [font-stretch:75%] tabular-nums">
        {children}
      </dd>
    </div>
  );
}
