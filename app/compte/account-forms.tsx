"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert, FormField, fieldA11y } from "@/components/forms/form-field";
import { useActionForm } from "@/components/forms/use-action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { profileSchema, type ProfileInput } from "@/lib/validation/account";

import { deleteMyAccount, updateProfile } from "./actions";

export function ProfileForm({ defaults }: { defaults: ProfileInput }) {
  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaults,
  });
  const { onSubmit, pending, error, success } = useActionForm(form, updateProfile);
  const errors = form.formState.errors;
  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 grid gap-5 sm:grid-cols-2">
      <FormField id="fullName" label="Nom complet" error={errors.fullName?.message}>
        <Input
          autoComplete="name"
          className="h-11 text-base"
          {...fieldA11y("fullName", errors.fullName)}
          {...form.register("fullName")}
        />
      </FormField>
      <FormField id="phone" label="Téléphone" error={errors.phone?.message}>
        <Input
          type="tel"
          autoComplete="tel"
          className="h-11 text-base"
          {...fieldA11y("phone", errors.phone)}
          {...form.register("phone")}
        />
      </FormField>
      <div className="space-y-3 sm:col-span-2">
        {error ? <FormAlert tone="error">{error}</FormAlert> : null}
        {success ? <FormAlert tone="success">{success}</FormAlert> : null}
        <Button type="submit" className="h-11 px-5 text-base" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}

export function DeleteAccountForm() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <Button type="button" variant="outline" className="h-11 px-5" onClick={() => setOpen(true)}>
        Supprimer mon compte et mes données
      </Button>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await deleteMyAccount(value);
          if (result && !result.ok) setError(result.message);
        });
      }}
    >
      <FormField
        id="confirm-delete"
        label="Écrivez SUPPRIMER pour confirmer"
        hint="Cette action est définitive."
        error={error ?? undefined}
      >
        <Input
          className="h-11 max-w-xs text-base"
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          {...fieldA11y("confirm-delete", error, true)}
        />
      </FormField>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="destructive" className="h-11 px-5" disabled={pending}>
          {pending ? "Suppression…" : "Supprimer définitivement"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 px-5"
          disabled={pending}
          onClick={() => setOpen(false)}
        >
          Garder mon compte
        </Button>
      </div>
    </form>
  );
}
