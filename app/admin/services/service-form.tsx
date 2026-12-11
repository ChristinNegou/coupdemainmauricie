"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Resolver } from "react-hook-form";

import { FormAlert, FormField, fieldA11y } from "@/components/forms/form-field";
import { useActionForm } from "@/components/forms/use-action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { serviceSchema, type ServiceInput } from "@/lib/validation/admin";

import { updateService } from "./actions";

export function ServiceForm({ initial, slug }: { initial: ServiceInput; slug: string }) {
  const form = useForm<ServiceInput>({
    resolver: zodResolver(serviceSchema) as unknown as Resolver<ServiceInput>,
    defaultValues: initial,
  });
  const { onSubmit, pending, error, success } = useActionForm(form, updateService);
  const e = form.formState.errors;
  const id = (name: string) => `${slug}-${name}`;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={id("nameFr")} label="Nom" error={e.nameFr?.message}>
          <Input {...fieldA11y(id("nameFr"), e.nameFr)} {...form.register("nameFr")} />
        </FormField>
        <FormField id={id("sortOrder")} label="Ordre d'affichage" error={e.sortOrder?.message}>
          <Input
            type="number"
            {...fieldA11y(id("sortOrder"), e.sortOrder)}
            {...form.register("sortOrder")}
          />
        </FormField>
      </div>
      <FormField
        id={id("descriptionFr")}
        label="Description courte"
        error={e.descriptionFr?.message}
      >
        <Textarea
          rows={2}
          {...fieldA11y(id("descriptionFr"), e.descriptionFr)}
          {...form.register("descriptionFr")}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id={id("baseRate")} label="Taux horaire ($/h)" error={e.baseRate?.message}>
          <Input
            inputMode="decimal"
            {...fieldA11y(id("baseRate"), e.baseRate)}
            {...form.register("baseRate")}
          />
        </FormField>
        <FormField
          id={id("extraWorkerRate")}
          label="Travailleur de plus ($/h)"
          error={e.extraWorkerRate?.message}
        >
          <Input
            inputMode="decimal"
            {...fieldA11y(id("extraWorkerRate"), e.extraWorkerRate)}
            {...form.register("extraWorkerRate")}
          />
        </FormField>
        <FormField
          id={id("lateCancelFee")}
          label="Frais d'annulation tardive ($)"
          error={e.lateCancelFee?.message}
        >
          <Input
            inputMode="decimal"
            {...fieldA11y(id("lateCancelFee"), e.lateCancelFee)}
            {...form.register("lateCancelFee")}
          />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id={id("minHours")} label="Durée minimale (h)" error={e.minHours?.message}>
          <Input
            type="number"
            step={0.5}
            {...fieldA11y(id("minHours"), e.minHours)}
            {...form.register("minHours")}
          />
        </FormField>
        <FormField
          id={id("includedWorkers")}
          label="Travailleurs inclus"
          error={e.includedWorkers?.message}
        >
          <Input
            type="number"
            {...fieldA11y(id("includedWorkers"), e.includedWorkers)}
            {...form.register("includedWorkers")}
          />
        </FormField>
        <FormField id={id("maxWorkers")} label="Travailleurs maximum" error={e.maxWorkers?.message}>
          <Input
            type="number"
            {...fieldA11y(id("maxWorkers"), e.maxWorkers)}
            {...form.register("maxWorkers")}
          />
        </FormField>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="accent-primary size-4" {...form.register("isActive")} />
        Service offert (visible et réservable)
      </label>
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      {success ? <FormAlert tone="success">{success}</FormAlert> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </form>
  );
}
