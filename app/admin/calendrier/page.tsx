import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Loading, PageTitle } from "@/components/admin/page-title";
import { SERVICE_COLORS, StatusBadge } from "@/components/admin/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { addDays, isIsoDate, todayInZone } from "@/lib/availability";
import { getCalendarBookings, startOfWeek, type AdminBookingRow } from "@/lib/data/admin";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Calendrier", robots: { index: false } };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const dayHeader = new Intl.DateTimeFormat("fr-CA", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const monthTitle = new Intl.DateTimeFormat("fr-CA", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const utc = (d: string) => new Date(`${d}T12:00:00Z`);

export default function CalendarPage({ searchParams }: PageProps<"/admin/calendrier">) {
  return (
    <>
      <PageTitle>Calendrier</PageTitle>
      <Suspense fallback={<Loading />}>
        <Calendar searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Calendar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin(); // avant toute lecture de l'heure (et revérification du rôle)
  const sp = await searchParams;
  const view = one(sp.vue) === "mois" ? "mois" : "semaine";
  const today = todayInZone(new Date());
  const anchor = isIsoDate(one(sp.date) ?? "") ? (one(sp.date) as string) : today;

  let from: string;
  let to: string;
  let prev: string;
  let next: string;
  let title: string;
  if (view === "semaine") {
    from = startOfWeek(anchor);
    to = addDays(from, 6);
    prev = addDays(from, -7);
    next = addDays(from, 7);
    title = `Semaine du ${dayHeader.format(utc(from))}`;
  } else {
    const first = `${anchor.slice(0, 7)}-01`;
    from = startOfWeek(first);
    const [y, m] = first.split("-").map(Number);
    const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
    const prevMonth = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
    to = addDays(startOfWeek(addDays(nextMonth, -1)), 6);
    prev = prevMonth;
    next = nextMonth;
    title = monthTitle.format(utc(first));
  }

  const bookings = await getCalendarBookings(from, to); // revérifie le rôle admin
  const byDay = new Map<string, AdminBookingRow[]>();
  for (const b of bookings)
    byDay.set(b.scheduled_date, [...(byDay.get(b.scheduled_date) ?? []), b]);
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);

  const href = (date: string, v = view) => `/admin/calendrier?vue=${v}&date=${date}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={href(prev)} className={cn(buttonVariants({ variant: "outline" }), "h-9")}>
            Précédent
          </Link>
          <Link href={href(today)} className={cn(buttonVariants({ variant: "outline" }), "h-9")}>
            Aujourd&apos;hui
          </Link>
          <Link href={href(next)} className={cn(buttonVariants({ variant: "outline" }), "h-9")}>
            Suivant
          </Link>
          <p className="text-ink ml-2 text-lg font-bold first-letter:uppercase" aria-live="polite">
            {title}
          </p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Vue">
          <Link
            href={href(anchor, "semaine")}
            aria-current={view === "semaine" ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: view === "semaine" ? "default" : "outline" }),
              "h-9",
            )}
          >
            Semaine
          </Link>
          <Link
            href={href(anchor, "mois")}
            aria-current={view === "mois" ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: view === "mois" ? "default" : "outline" }),
              "h-9",
            )}
          >
            Mois
          </Link>
        </div>
      </div>

      <ul className="text-muted-foreground flex flex-wrap gap-4 text-xs" aria-label="Légende">
        {Object.entries({
          demenagement: "Déménagement",
          manutention: "Manutention",
          nettoyage: "Nettoyage",
          plomberie: "Plomberie",
        }).map(([slug, label]) => (
          <li key={slug} className="flex items-center gap-1.5">
            <span
              className={cn("inline-block size-3 rounded-sm border-l-4", SERVICE_COLORS[slug])}
            />
            {label}
          </li>
        ))}
      </ul>

      <div className={cn("grid gap-2", view === "semaine" ? "md:grid-cols-7" : "grid-cols-7")}>
        {days.map((day) => {
          const items = byDay.get(day) ?? [];
          const outside = view === "mois" && day.slice(0, 7) !== anchor.slice(0, 7);
          return (
            <section
              key={day}
              aria-label={dayHeader.format(utc(day))}
              className={cn(
                "min-h-24 rounded-lg border bg-white p-2",
                view === "semaine" && "md:min-h-64",
                day === today && "ring-primary ring-2",
                outside && "opacity-50",
              )}
            >
              <p className="text-ink mb-1 text-xs font-semibold capitalize">
                {dayHeader.format(utc(day))}
              </p>
              <ul className="space-y-1">
                {items.map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/admin/reservations/${b.id}`}
                      className={cn(
                        "block rounded border-l-4 px-1.5 py-1 text-xs hover:underline",
                        SERVICE_COLORS[b.services?.slug ?? ""] ?? "bg-muted",
                      )}
                    >
                      <span className="font-semibold tabular-nums">{formatTime(b.start_time)}</span>{" "}
                      {b.contact_name}
                      {view === "semaine" ? (
                        <span className="mt-1 block">
                          <StatusBadge status={b.status} />
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
