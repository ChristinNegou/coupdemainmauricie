"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";

import { FormAlert, FormField, fieldA11y } from "@/components/forms/form-field";
import { useActionForm } from "@/components/forms/use-action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AUTH_PATHS } from "@/lib/auth-paths";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/lib/validation/auth";

import { requestPasswordReset } from "../actions";

export function ForgotPasswordForm() {
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { onSubmit, pending, error, success } = useActionForm(form, requestPasswordReset);
  const errors = form.formState.errors;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormField id="email" label="Courriel" error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="email"
          className="h-11 text-base"
          {...fieldA11y("email", errors.email)}
          {...form.register("email")}
        />
      </FormField>
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      {success ? <FormAlert tone="success">{success}</FormAlert> : null}
      <Button type="submit" disabled={pending} className="h-12 w-full text-base font-semibold">
        {pending ? "Envoi…" : "Recevoir le lien"}
      </Button>
      <p className="text-muted-foreground border-t pt-6 text-sm">
        <Link
          href={AUTH_PATHS.signIn}
          className="text-primary font-medium underline underline-offset-4"
        >
          Retour à la connexion
        </Link>
      </p>
    </form>
  );
}
