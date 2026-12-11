"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Resolver } from "react-hook-form";

import { FormAlert, FormField, fieldA11y } from "@/components/forms/form-field";
import { useActionForm } from "@/components/forms/use-action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { settingsSchema, type SettingsInput } from "@/lib/validation/admin";

import { saveSettings } from "./actions";

export function SettingsForm({ initial }: { initial: SettingsInput }) {
  const form = useForm<SettingsInput>({
    resolver: zodResolver(settingsSchema) as unknown as Resolver<SettingsInput>,
    defaultValues: initial,
  });
  const { onSubmit, pending, error, success } = useActionForm(form, saveSettings);
  const e = form.formState.errors;
  const text = (
    name: keyof SettingsInput,
    label: string,
    hint?: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <FormField id={name} label={label} hint={hint} error={e[name]?.message}>
      <Input {...props} {...fieldA11y(name, e[name], !!hint)} {...form.register(name)} />
    </FormField>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      <fieldset className="space-y-4 rounded-xl border bg-white p-5">
        <legend className="text-ink px-1 text-xl font-bold">Entreprise</legend>
        {text("businessName", "Nom de l'entreprise")}
        <div className="grid gap-4 sm:grid-cols-2">
          {text("privacyOfficerName", "Responsable de la protection des renseignements (Loi 25)")}
          {text("privacyOfficerEmail", "Courriel du responsable", undefined, { type: "email" })}
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-xl border bg-white p-5">
        <legend className="text-ink px-1 text-xl font-bold">Taxes</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-primary size-4"
            {...form.register("taxesEnabled")}
          />
          Inscrit aux taxes (ajouter la TPS et la TVQ aux prix)
        </label>
        {e.taxesEnabled ? (
          <p className="text-destructive text-sm">{e.taxesEnabled.message}</p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {text("gstNumber", "Numéro de TPS")}
          {text("qstNumber", "Numéro de TVQ")}
          {text("gstRate", "Taux de TPS (%)", undefined, { inputMode: "decimal" })}
          {text("qstRate", "Taux de TVQ (%)", undefined, { inputMode: "decimal" })}
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-xl border bg-white p-5">
        <legend className="text-ink px-1 text-xl font-bold">Plomberie</legend>
        {text("rbqLicenseNumber", "Numéro de licence RBQ")}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-primary size-4"
            {...form.register("plumbingEnabled")}
          />
          Offrir la plomberie sur le site
        </label>
        {e.plumbingEnabled ? (
          <p className="text-destructive text-sm">{e.plumbingEnabled.message}</p>
        ) : null}
      </fieldset>

      <fieldset className="space-y-4 rounded-xl border bg-white p-5">
        <legend className="text-ink px-1 text-xl font-bold">Réservations</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {text(
            "travelFee",
            "Frais de déplacement ($)",
            "Ajoutés au prix de chaque réservation. 0 = aucuns.",
            { inputMode: "decimal" },
          )}
          {text("cancellationHours", "Délai d'annulation sans frais (heures)", undefined, {
            type: "number",
          })}
          {text("minNoticeHours", "Préavis minimum (heures)", undefined, { type: "number" })}
          {text("bookingHorizonDays", "Réservation possible jusqu'à (jours)", undefined, {
            type: "number",
          })}
        </div>
      </fieldset>

      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      {success ? <FormAlert tone="success">{success}</FormAlert> : null}
      <Button type="submit" disabled={pending} className="h-11 px-6">
        {pending ? "Enregistrement…" : "Enregistrer les paramètres"}
      </Button>
    </form>
  );
}
