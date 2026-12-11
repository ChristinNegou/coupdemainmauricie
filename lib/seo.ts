import type { OpeningHours, Service } from "@/lib/data/public";
import { publicEnv } from "@/lib/env.public";
import { siteConfig } from "@/lib/site-config";

const SCHEMA_DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export function absoluteUrl(path = "/"): string {
  return new URL(path, publicEnv.NEXT_PUBLIC_SITE_URL).toString();
}

/** JSON-LD LocalBusiness (nom, zone desservie, téléphone, heures). */
export function localBusinessJsonLd(hours: OpeningHours[]) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": absoluteUrl("/#entreprise"),
    name: siteConfig.name,
    url: absoluteUrl("/"),
    telephone: "+1-438-899-3164",
    email: siteConfig.email,
    address: {
      "@type": "PostalAddress",
      addressLocality: siteConfig.city,
      addressRegion: "QC",
      addressCountry: "CA",
    },
    areaServed: {
      "@type": "GeoCircle",
      geoMidpoint: { "@type": "GeoCoordinates", latitude: 46.3432, longitude: -72.5477 },
      geoRadius: 50000,
    },
    priceRange: "$$",
    openingHoursSpecification: hours.map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: SCHEMA_DAYS[h.weekday],
      opens: h.openTime.slice(0, 5),
      closes: h.closeTime.slice(0, 5),
    })),
  };
}

/** JSON-LD Service avec le taux horaire de base. */
export function serviceJsonLd(service: Service, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name_fr,
    serviceType: service.name_fr,
    description,
    url: absoluteUrl(`/services/${service.slug}`),
    provider: { "@id": absoluteUrl("/#entreprise") },
    areaServed: { "@type": "City", name: siteConfig.city },
    offers: {
      "@type": "Offer",
      priceCurrency: "CAD",
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: (service.base_rate_cents / 100).toFixed(2),
        priceCurrency: "CAD",
        unitCode: "HUR",
        unitText: "heure",
      },
    },
  };
}
