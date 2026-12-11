"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { FormAlert, FormField, fieldA11y } from "@/components/forms/form-field";
import { useActionForm } from "@/components/forms/use-action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { newPasswordSchema, type NewPasswordInput } from "@/lib/validation/auth";

import { updatePassword } from "../../actions";

export function NewPasswordForm() {
  const form = useForm<NewPasswordInput>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });
  const { onSubmit, pending, error } = useActionForm(form, updatePassword);
  const errors = form.formState.errors;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormField
        id="password"
        label="Nouveau mot de passe"
        hint="Au moins 8 caractères."
        error={errors.password?.message}
      >
        <Input
          type="password"
          autoComplete="new-password"
          className="h-11 text-base"
          {...fieldA11y("password", errors.password, true)}
          {...form.register("password")}
        />
      </FormField>
      <FormField id="confirm" label="Confirmez le mot de passe" error={errors.confirm?.message}>
        <Input
          type="password"
          autoComplete="new-password"
          className="h-11 text-base"
          {...fieldA11y("confirm", errors.confirm)}
          {...form.register("confirm")}
        />
      </FormField>
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <Button type="submit" disabled={pending} className="h-12 w-full text-base font-semibold">
        {pending ? "Enregistrement…" : "Enregistrer le mot de passe"}
      </Button>
    </form>
  );
}
