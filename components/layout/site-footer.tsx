import { cacheLife } from "next/cache";
import Link from "next/link";

import { getOpeningHours, getPublicSettings } from "@/lib/data/public";
import { formatTime, WEEKDAYS_FR } from "@/lib/format";
import { mainNav, siteConfig } from "@/lib/site-config";

export async function SiteFooter() {
  "use cache";
  cacheLife("hours");

  const [settings, hours] = await Promise.all([getPublicSettings(), getOpeningHours()]);
  const year = new Date().getFullYear();
  // Lundi en premier, dimanche en dernier
  const week = [1, 2, 3, 4, 5, 6, 0].map((d) => ({
    day: WEEKDAYS_FR[d],
    rule: hours.find((h) => h.weekday === d),
  }));

  return (
    <footer className="bg-ink mt-auto text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <p className="text-xl font-extrabold [font-stretch:75%]">{siteConfig.name}</p>
          <p className="max-w-xs text-sm text-white/80">{siteConfig.serviceArea}</p>
          <p className="text-sm">
            <a
              href={siteConfig.phoneHref}
              className="font-semibold underline-offset-4 hover:underline"
            >
              {siteConfig.phone}
            </a>
            <br />
            <a href={`mailto:${siteConfig.email}`} className="underline-offset-4 hover:underline">
              {siteConfig.email}
            </a>
          </p>
          {settings.plumbingAvailable && settings.rbqLicenseNumber ? (
            <p className="text-sm text-white/80">Licence RBQ : {settings.rbqLicenseNumber}</p>
          ) : null}
        </div>

        <div>
          <h2 className="mb-3 text-base font-bold">Heures d&apos;ouverture</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-white/80">
            {week.map(({ day, rule }) => (
              <div key={day} className="contents">
                <dt className="capitalize">{day}</dt>
                <dd>
                  {rule ? `${formatTime(rule.openTime)} à ${formatTime(rule.closeTime)}` : "Fermé"}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <nav aria-label="Pied de page">
          <h2 className="mb-3 text-base font-bold">Liens</h2>
          <ul className="space-y-1 text-sm text-white/80">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-white hover:underline">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/conditions" className="hover:text-white hover:underline">
                Conditions de service
              </Link>
            </li>
            <li>
              <Link href="/confidentialite" className="hover:text-white hover:underline">
                Politique de confidentialité
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-white/70 sm:px-6">
          © {year} {settings.businessName || siteConfig.name}
          {settings.taxesEnabled
            ? null
            : " — Fournisseur non inscrit aux fichiers de la TPS et de la TVQ"}
        </p>
      </div>
    </footer>
  );
}
