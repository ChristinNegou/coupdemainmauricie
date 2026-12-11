import Link from "next/link";

import type { Service } from "@/lib/data/public";
import { formatCents, formatHours } from "@/lib/format";

/**
 * Tableau de tarifs « affiché », façon pancarte de prix : l'élément fort de l'accueil.
 */
export function RateBoard({ services }: { services: Service[] }) {
  return (
    <div className="bg-ink rounded-xl p-2 text-white shadow-[0_1px_0_0_var(--signal)_inset]">
      <div className="flex items-baseline justify-between px-4 pt-3 pb-2">
        <h2 className="text-lg font-bold">Tarifs horaires</h2>
        <p className="text-sm text-white/75">taxes en sus s&apos;il y a lieu</p>
      </div>
      <ul className="divide-y divide-white/15 rounded-lg bg-white/5">
        {services.map((s) => (
          <li key={s.id}>
            <Link
              href={`/services/${s.slug}`}
              className="group focus-visible:ring-signal flex items-center gap-4 rounded-lg px-4 py-4 outline-none hover:bg-white/10 focus-visible:ring-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-tight font-bold group-hover:underline">
                  {s.name_fr}
                </span>
                <span className="block text-sm text-white/75">
                  {s.included_workers > 1
                    ? `${s.included_workers} travailleurs inclus`
                    : "1 travailleur"}
                  {" — minimum "}
                  {formatHours(Number(s.min_hours))}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-4xl leading-none font-extrabold [font-stretch:70%] tabular-nums sm:text-5xl">
                  {formatCents(s.base_rate_cents)}
                </span>
                <span className="block text-sm text-white/75">de l&apos;heure</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
