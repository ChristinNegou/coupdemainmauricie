import type { Metadata } from "next";
import { Suspense } from "react";

import {
  BookingWizard,
  WizardPlaceholder,
  type WizardService,
} from "@/components/booking/booking-wizard";
import { getCurrentUser } from "@/lib/auth";
import { getCalendarAvailability } from "@/lib/data/availability";
import { getBookableServices, getPublicSettings } from "@/lib/data/public";
import { rateSnapshotFromService } from "@/lib/pricing";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Réserver",
  description: `Réservez un déménagement, de la manutention ou du nettoyage à ${siteConfig.city}. Prix fixe payé en ligne, sans compte.`,
  alternates: { canonical: "/reserver" },
};

export default function ReserverPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%] sm:text-6xl">
        Réserver
      </h1>
      <p className="text-muted-foreground mt-3 mb-10 max-w-prose text-lg">
        Quelques minutes suffisent, sans créer de compte. Le prix affiché est celui que vous payez,
        sans supplément à la fin du travail.
      </p>
      <Suspense fallback={<WizardPlaceholder />}>
        <BookingLoader />
      </Suspense>
    </div>
  );
}

async function BookingLoader() {
  const [user, services, settings] = await Promise.all([
    getCurrentUser(),
    getBookableServices(),
    getPublicSettings(),
  ]);
  const availability = await getCalendarAvailability(settings.bookingHorizonDays);

  const wizardServices: WizardService[] = services.map((s) => ({
    slug: s.slug,
    name: s.name_fr,
    description: s.description_fr,
    rates: rateSnapshotFromService(s),
    maxWorkers: s.max_workers,
    requiresTwoAddresses: s.requires_two_addresses,
  }));

  return (
    <BookingWizard
      services={wizardServices}
      settings={{
        taxesEnabled: settings.taxesEnabled,
        gstRate: settings.gstRate,
        qstRate: settings.qstRate,
        travelFeeCents: settings.travelFeeCents,
        cancellationHours: settings.cancellationHours,
        minNoticeHours: settings.minNoticeHours,
        horizonDays: settings.bookingHorizonDays,
      }}
      availability={availability}
      user={user ? { fullName: user.full_name, email: user.email, phone: user.phone } : null}
    />
  );
}
