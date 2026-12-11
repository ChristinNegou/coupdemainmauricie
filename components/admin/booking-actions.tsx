"use client";

import { useState, useTransition } from "react";

import {
  cancelBooking,
  completeBooking,
  confirmBooking,
  refundAction,
  rejectBooking,
  rescheduleBooking,
  saveAdminNotes,
  startBooking,
} from "@/app/admin/reservations/[id]/actions";
import { FormAlert } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/action-result";
import type { BookingStatus } from "@/lib/booking-status";
import { formatCentsExact } from "@/lib/format";
import { centsToInput } from "@/lib/money-input";

type Panel = null | "reject" | "cancel" | "refund" | "reschedule";

/**
 * Actions de l'admin sur une réservation. Les boutons affichés dépendent du statut ;
 * le serveur revérifie de toute façon chaque transition et chaque montant.
 */
export function BookingActions({
  bookingId,
  status,
  date,
  time,
  refundableCents,
  cancellation,
  notes,
}: {
  bookingId: string;
  status: BookingStatus;
  date: string;
  time: string;
  refundableCents: number;
  cancellation: { refundCents: number; feeCents: number; late: boolean } | null;
  notes: string;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<ActionResult>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setResult(null);
    startTransition(async () => {
      const r = await action();
      setResult(r);
      if (r.ok) setPanel(null);
    });
  };

  const canCancel = status === "requested" || status === "confirmed";
  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? null : p));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {status === "requested" ? (
          <>
            <Button disabled={pending} onClick={() => run(() => confirmBooking(bookingId))}>
              Confirmer
            </Button>
            <Button variant="outline" disabled={pending} onClick={() => toggle("reject")}>
              Refuser et rembourser
            </Button>
          </>
        ) : null}
        {status === "confirmed" ? (
          <Button
            disabled={pending}
            onClick={() =>
              run(() => startBooking(bookingId), "Marquer le travail comme commencé ?")
            }
          >
            Démarrer le travail
          </Button>
        ) : null}
        {status === "in_progress" ? (
          <Button
            disabled={pending}
            onClick={() =>
              run(() => completeBooking(bookingId), "Marquer le travail comme terminé ?")
            }
          >
            Terminer le travail
          </Button>
        ) : null}
        {canCancel ? (
          <>
            <Button variant="outline" disabled={pending} onClick={() => toggle("reschedule")}>
              Reprogrammer
            </Button>
            <Button variant="outline" disabled={pending} onClick={() => toggle("cancel")}>
              Annuler
            </Button>
          </>
        ) : null}
        {refundableCents > 0 ? (
          <Button variant="outline" disabled={pending} onClick={() => toggle("refund")}>
            Rembourser
          </Button>
        ) : null}
      </div>

      {result ? (
        <FormAlert tone={result.ok ? "success" : "error"}>{result.message}</FormAlert>
      ) : null}

      {panel === "reject" ? (
        <ReasonPanel
          title="Refuser la demande"
          help={`Le client est remboursé en entier (${formatCentsExact(refundableCents)}).`}
          submitLabel="Refuser et rembourser"
          pending={pending}
          onSubmit={(motif) => run(() => rejectBooking(bookingId, motif))}
        />
      ) : null}

      {panel === "cancel" && cancellation ? (
        <CancelPanel
          cancellation={cancellation}
          refundableCents={refundableCents}
          pending={pending}
          onSubmit={(motif, mode) => run(() => cancelBooking({ bookingId, motif, mode }))}
        />
      ) : null}

      {panel === "refund" ? (
        <RefundPanel
          refundableCents={refundableCents}
          pending={pending}
          onSubmit={(montant, motif) =>
            run(
              () => refundAction({ bookingId, montant, motif }),
              `Rembourser ${montant} $ ? Cette action est irréversible.`,
            )
          }
        />
      ) : null}

      {panel === "reschedule" ? (
        <ReschedulePanel
          date={date}
          time={time}
          pending={pending}
          onSubmit={(d, h) => run(() => rescheduleBooking({ bookingId, date: d, heure: h }))}
        />
      ) : null}

      <NotesForm bookingId={bookingId} initial={notes} />
    </div>
  );
}

const panelClass = "space-y-3 rounded-xl border bg-white p-4";

function ReasonPanel(props: {
  title: string;
  help: string;
  submitLabel: string;
  pending: boolean;
  onSubmit: (motif: string) => void;
}) {
  const [motif, setMotif] = useState("");
  return (
    <form
      className={panelClass}
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit(motif);
      }}
    >
      <p className="text-ink font-bold">{props.title}</p>
      <p className="text-muted-foreground text-sm">{props.help}</p>
      <Label htmlFor="motif-refus">Motif (gardé dans l&apos;historique)</Label>
      <Textarea
        id="motif-refus"
        required
        minLength={3}
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
      />
      <Button type="submit" disabled={props.pending}>
        {props.submitLabel}
      </Button>
    </form>
  );
}

function CancelPanel(props: {
  cancellation: { refundCents: number; feeCents: number; late: boolean };
  refundableCents: number;
  pending: boolean;
  onSubmit: (motif: string, mode: "politique" | "complet" | "aucun") => void;
}) {
  const [motif, setMotif] = useState("");
  const [mode, setMode] = useState<"politique" | "complet" | "aucun">("politique");
  const c = props.cancellation;
  return (
    <form
      className={panelClass}
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit(motif, mode);
      }}
    >
      <p className="text-ink font-bold">Annuler la réservation</p>
      <fieldset className="space-y-2 text-sm">
        <legend className="mb-1 font-medium">Remboursement</legend>
        <label className="flex gap-2">
          <input
            type="radio"
            name="mode"
            checked={mode === "politique"}
            onChange={() => setMode("politique")}
          />
          <span>
            Selon la politique : {formatCentsExact(c.refundCents)}
            {c.late
              ? ` (annulation tardive, ${formatCentsExact(c.feeCents)} retenus)`
              : " (complet)"}
          </span>
        </label>
        <label className="flex gap-2">
          <input
            type="radio"
            name="mode"
            checked={mode === "complet"}
            onChange={() => setMode("complet")}
          />
          <span>Complet : {formatCentsExact(props.refundableCents)}</span>
        </label>
        <label className="flex gap-2">
          <input
            type="radio"
            name="mode"
            checked={mode === "aucun"}
            onChange={() => setMode("aucun")}
          />
          <span>Aucun remboursement</span>
        </label>
      </fieldset>
      <Label htmlFor="motif-annulation">Motif</Label>
      <Textarea
        id="motif-annulation"
        required
        minLength={3}
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
      />
      <Button type="submit" disabled={props.pending}>
        Annuler la réservation
      </Button>
    </form>
  );
}

function RefundPanel(props: {
  refundableCents: number;
  pending: boolean;
  onSubmit: (montant: string, motif: string) => void;
}) {
  const [montant, setMontant] = useState(centsToInput(props.refundableCents));
  const [motif, setMotif] = useState("");
  return (
    <form
      className={panelClass}
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit(montant, motif);
      }}
    >
      <p className="text-ink font-bold">Rembourser</p>
      <p className="text-muted-foreground text-sm">
        Maximum : {formatCentsExact(props.refundableCents)}. Le statut de la réservation ne change
        pas.
      </p>
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <div className="grid gap-1">
          <Label htmlFor="montant">Montant ($)</Label>
          <Input
            id="montant"
            inputMode="decimal"
            required
            value={montant}
            onChange={(e) => setMontant(e.target.value)}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="motif-remb">Motif</Label>
          <Input
            id="motif-remb"
            required
            minLength={3}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" disabled={props.pending}>
        Rembourser
      </Button>
    </form>
  );
}

function ReschedulePanel(props: {
  date: string;
  time: string;
  pending: boolean;
  onSubmit: (date: string, heure: string) => void;
}) {
  const [date, setDate] = useState(props.date);
  const [heure, setHeure] = useState(props.time.slice(0, 5));
  return (
    <form
      className={panelClass}
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit(date, heure);
      }}
    >
      <p className="text-ink font-bold">Reprogrammer</p>
      <p className="text-muted-foreground text-sm">
        Heures d&apos;ouverture et capacité du jour vérifiées. Le prix ne change pas.
      </p>
      <div className="flex flex-wrap gap-3">
        <div className="grid gap-1">
          <Label htmlFor="nouvelle-date">Date</Label>
          <Input
            id="nouvelle-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="nouvelle-heure">Heure</Label>
          <Input
            id="nouvelle-heure"
            type="time"
            step={1800}
            required
            value={heure}
            onChange={(e) => setHeure(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" disabled={props.pending}>
        Enregistrer
      </Button>
    </form>
  );
}

function NotesForm({ bookingId, initial }: { bookingId: string; initial: string }) {
  const [notes, setNotes] = useState(initial);
  const [message, setMessage] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => setMessage(await saveAdminNotes(bookingId, notes)));
      }}
    >
      <Label htmlFor="notes-internes">Notes internes (invisibles pour le client)</Label>
      <Textarea
        id="notes-internes"
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>
          Enregistrer les notes
        </Button>
        {message ? (
          <span
            role="status"
            className={message.ok ? "text-sm text-emerald-700" : "text-destructive text-sm"}
          >
            {message.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
