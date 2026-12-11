import type { Metadata } from "next";
import { Suspense } from "react";

import { Loading, PageTitle } from "@/components/admin/page-title";
import { getServicesAdmin, getSettingsAdmin } from "@/lib/data/admin";
import { centsToInput } from "@/lib/money-input";

import { ServiceForm } from "./service-form";

export const metadata: Metadata = { title: "Services et tarifs", robots: { index: false } };

export default function ServicesPage() {
  return (
    <>
      <PageTitle>Services et tarifs</PageTitle>
      <p className="text-muted-foreground -mt-3 mb-6 max-w-prose text-sm">
        Les changements s&apos;appliquent aux nouvelles réservations. Les réservations existantes
        gardent le prix payé.
      </p>
      <Suspense fallback={<Loading />}>
        <Services />
      </Suspense>
    </>
  );
}

async function Services() {
  const [services, settings] = await Promise.all([getServicesAdmin(), getSettingsAdmin()]);
  return (
    <div className="space-y-6">
      {services.map((s) => (
        <section
          key={s.id}
          aria-labelledby={`svc-${s.slug}`}
          className="rounded-xl border bg-white p-5"
        >
          <h2 id={`svc-${s.slug}`} className="text-ink mb-4 text-xl font-bold">
            {s.name_fr}
            {!s.is_active ? (
              <span className="text-muted-foreground ml-2 text-sm font-normal">(désactivé)</span>
            ) : null}
          </h2>
          {s.slug === "plomberie" && !(settings.plumbing_enabled && settings.rbq_license_number) ? (
            <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              La plomberie reste invisible sur le site tant que la licence RBQ n&apos;est pas
              inscrite et que la plomberie n&apos;est pas activée dans les paramètres.
            </p>
          ) : null}
          <ServiceForm
            slug={s.slug}
            initial={{
              id: s.id,
              nameFr: s.name_fr,
              descriptionFr: s.description_fr,
              baseRate: centsToInput(s.base_rate_cents),
              extraWorkerRate: centsToInput(s.extra_worker_rate_cents),
              lateCancelFee: centsToInput(s.late_cancel_fee_cents),
              includedWorkers: s.included_workers,
              maxWorkers: s.max_workers,
              minHours: Number(s.min_hours),
              sortOrder: s.sort_order,
              isActive: s.is_active,
            }}
          />
        </section>
      ))}
    </div>
  );
}
