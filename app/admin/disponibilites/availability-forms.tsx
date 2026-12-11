"use client";

import { useState, useTransition } from "react";

import { FormAlert } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";
import { WEEKDAYS_FR } from "@/lib/format";
import type { OpeningHoursInput } from "@/lib/validation/admin";

import { addBlackout, removeBlackout, saveOpeningHours } from "./actions";

type Day = OpeningHoursInput["days"][number];
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // lundi → dimanche

export function OpeningHoursForm({ initial }: { initial: Day[] }) {
  const [days, setDays] = useState(initial);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const update = (weekday: number, patch: Partial<Day>) =>
    setDays((all) => all.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => setResult(await saveOpeningHours({ days })));
      }}
      className="space-y-4"
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-muted-foreground">
              <th scope="col" className="py-2 pr-3 font-medium">
                Jour
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Ouvert
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Ouverture
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Fermeture
              </th>
              <th scope="col" className="py-2 font-medium">
                Réservations max.
              </th>
            </tr>
          </thead>
          <tbody>
            {ORDER.map((weekday) => {
              const d = days.find((x) => x.weekday === weekday)!;
              const name = WEEKDAYS_FR[weekday];
              return (
                <tr key={weekday} className="border-t">
                  <th scope="row" className="py-2 pr-3 font-medium capitalize">
                    {name}
                  </th>
                  <td className="py-2 pr-3">
                    <input
                      type="checkbox"
                      aria-label={`Ouvert le ${name}`}
                      className="accent-primary size-4"
                      checked={d.open}
                      onChange={(e) => update(weekday, { open: e.target.checked })}
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <Input
                      type="time"
                      step={1800}
                      aria-label={`Ouverture le ${name}`}
                      disabled={!d.open}
                      value={d.openTime}
                      onChange={(e) => update(weekday, { openTime: e.target.value })}
                      className="w-32"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <Input
                      type="time"
                      step={1800}
                      aria-label={`Fermeture le ${name}`}
                      disabled={!d.open}
                      value={d.closeTime}
                      onChange={(e) => update(weekday, { closeTime: e.target.value })}
                      className="w-32"
                    />
                  </td>
                  <td className="py-2">
                    <Input
                      type="number"
                      min={0}
                      max={50}
                      aria-label={`Réservations maximum le ${name}`}
                      disabled={!d.open}
                      value={String(d.maxBookings)}
                      onChange={(e) => update(weekday, { maxBookings: Number(e.target.value) })}
                      className="w-24"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {result ? (
        <FormAlert tone={result.ok ? "success" : "error"}>{result.message}</FormAlert>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer les heures"}
      </Button>
    </form>
  );
}

export function BlackoutForm({
  blackouts,
}: {
  blackouts: { id: string; date: string; label: string; reason: string | null }[];
}) {
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const r = await addBlackout({ date, reason });
            setResult(r);
            if (r.ok) {
              setDate("");
              setReason("");
            }
          });
        }}
      >
        <div className="grid gap-1">
          <Label htmlFor="blackout-date">Date</Label>
          <Input
            id="blackout-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="blackout-reason">Raison (facultatif)</Label>
          <Input
            id="blackout-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-64"
          />
        </div>
        <Button type="submit" disabled={pending}>
          Bloquer la date
        </Button>
      </form>
      {result ? (
        <FormAlert tone={result.ok ? "success" : "error"}>{result.message}</FormAlert>
      ) : null}
      {blackouts.length ? (
        <ul className="divide-y rounded-lg border">
          {blackouts.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>
                <span className="font-medium capitalize">{b.label}</span>
                {b.reason ? <span className="text-muted-foreground"> — {b.reason}</span> : null}
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => startTransition(async () => setResult(await removeBlackout(b.id)))}
              >
                Débloquer
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">Aucune date bloquée à venir.</p>
      )}
    </div>
  );
}
