"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import {
  addDays,
  DAY_STATUS_LABELS,
  getDayStatus,
  getTimeSlots,
  todayInZone,
  type AvailabilityContext,
} from "@/lib/availability";
import { formatLongDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const WEEK_HEADERS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const monthFormat = new Intl.DateTimeFormat("fr-CA", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
function toUtcDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Calendrier mensuel + plages horaires (MANUEL §7.2, étape 4). */
export function DatePicker({
  ctx,
  date,
  time,
  onDateChange,
  onTimeChange,
  dateError,
  timeError,
}: {
  ctx: AvailabilityContext;
  date: string;
  time: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  dateError?: string;
  timeError?: string;
}) {
  const today = todayInZone(ctx.now);
  const lastDay = addDays(today, ctx.horizonDays);
  const [month, setMonth] = useState(() => (date || today).slice(0, 7)); // « AAAA-MM »

  const weeks = useMemo(() => {
    const first = `${month}-01`;
    const offset = (toUtcDate(first).getUTCDay() + 6) % 7; // lundi = 0
    const start = addDays(first, -offset);
    return Array.from({ length: 6 }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)),
    ).filter((week) => week.some((day) => day.startsWith(month)));
  }, [month]);

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(t.toISOString().slice(0, 7));
  };

  const slots = date ? getTimeSlots(date, ctx) : [];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            disabled={month <= today.slice(0, 7)}
            className={cn(buttonVariants({ variant: "outline" }), "size-10")}
            aria-label="Mois précédent"
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <p className="text-ink text-lg font-bold capitalize" aria-live="polite">
            {monthFormat.format(toUtcDate(`${month}-01`))}
          </p>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            disabled={month >= lastDay.slice(0, 7)}
            className={cn(buttonVariants({ variant: "outline" }), "size-10")}
            aria-label="Mois suivant"
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
        <table
          className="w-full table-fixed border-collapse text-center"
          aria-label="Choix de la date"
        >
          <thead>
            <tr>
              {WEEK_HEADERS.map((d) => (
                <th key={d} scope="col" className="text-muted-foreground pb-2 text-xs font-medium">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((day) => {
                  if (!day.startsWith(month)) return <td key={day} />;
                  const status = getDayStatus(day, ctx);
                  const available = status === "available";
                  const selected = day === date;
                  const label = `${formatLongDate(day)}${available ? "" : ` — ${DAY_STATUS_LABELS[status]}`}`;
                  return (
                    <td key={day} className="p-0.5">
                      <button
                        type="button"
                        disabled={!available}
                        aria-pressed={selected}
                        aria-label={label}
                        title={available ? undefined : DAY_STATUS_LABELS[status]}
                        onClick={() => onDateChange(day)}
                        className={cn(
                          "focus-visible:ring-ring/50 h-11 w-full rounded-lg text-sm font-semibold tabular-nums outline-none focus-visible:ring-3",
                          available && !selected && "text-ink hover:bg-muted border",
                          selected && "bg-primary text-primary-foreground",
                          !available &&
                            "text-muted-foreground/60 cursor-not-allowed line-through decoration-1",
                        )}
                      >
                        {Number(day.slice(8))}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-muted-foreground mt-3 text-xs">
          Dates barrées : fermé, complet ou hors délai. Réservation au moins {ctx.minNoticeHours} h
          à l&apos;avance.
        </p>
        {dateError ? (
          <p id="date-error" className="text-destructive mt-2 text-sm">
            {dateError}
          </p>
        ) : null}
      </div>

      <fieldset>
        <legend className="text-ink mb-3 text-lg font-bold">
          {date ? `Heure d'arrivée — ${formatLongDate(date)}` : "Heure d'arrivée"}
        </legend>
        {!date ? (
          <p className="text-muted-foreground text-sm">Choisissez d&apos;abord une date.</p>
        ) : slots.length === 0 ? (
          <p className="text-muted-foreground text-sm">Aucune plage disponible ce jour-là.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((slot) => (
              <button
                key={slot}
                type="button"
                aria-pressed={slot === time}
                onClick={() => onTimeChange(slot)}
                className={cn(
                  "focus-visible:ring-ring/50 h-11 rounded-lg border text-sm font-semibold tabular-nums outline-none focus-visible:ring-3",
                  slot === time
                    ? "bg-primary text-primary-foreground border-primary"
                    : "text-ink hover:bg-muted",
                )}
              >
                {formatTime(slot)}
              </button>
            ))}
          </div>
        )}
        {timeError ? (
          <p id="time-error" className="text-destructive mt-2 text-sm">
            {timeError}
          </p>
        ) : null}
      </fieldset>
    </div>
  );
}
