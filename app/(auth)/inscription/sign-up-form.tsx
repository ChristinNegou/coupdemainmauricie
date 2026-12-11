"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";

import { FormAlert, FormField, fieldA11y } from "@/components/forms/form-field";
import { useActionForm } from "@/components/forms/use-action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AUTH_PATHS } from "@/lib/auth-paths";
import { signUpSchema, type SignUpInput } from "@/lib/validation/auth";

import { signUp } from "../actions";

export function SignUpForm({ next: nextProp }: { next?: string } = {}) {
  const searchParams = useSearchParams();
  const next = nextProp ?? searchParams.get("suivant") ?? undefined;
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: "", email: "", phone: "", password: "" },
  });
  const { onSubmit, pending, error, success } = useActionForm(form, (v) => signUp(v, next));
  const errors = form.formState.errors;

  if (success) {
    return (
      <div role="status" className="bg-surface rounded-xl p-6">
        <MailCheck aria-hidden="true" className="text-primary size-8" />
        <h2 className="text-ink mt-3 text-2xl font-extrabold">Vérifiez vos courriels</h2>
        <p className="text-muted-foreground mt-2">{success}</p>
        <p className="text-muted-foreground mt-2 text-sm">
          Pensez à regarder dans les courriels indésirables.
        </p>
      </div>
    );
  }

  const signInHref = next
    ? `${AUTH_PATHS.signIn}?suivant=${encodeURIComponent(next)}`
    : AUTH_PATHS.signIn;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormField id="fullName" label="Nom complet" error={errors.fullName?.message}>
        <Input
          autoComplete="name"
          className="h-11 text-base"
          {...fieldA11y("fullName", errors.fullName)}
          {...form.register("fullName")}
        />
      </FormField>
      <FormField id="email" label="Courriel" error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="email"
          className="h-11 text-base"
          {...fieldA11y("email", errors.email)}
          {...form.register("email")}
        />
      </FormField>
      <FormField
        id="phone"
        label="Téléphone"
        hint="Pour vous joindre le jour du rendez-vous."
        error={errors.phone?.message}
      >
        <Input
          type="tel"
          autoComplete="tel"
          className="h-11 text-base"
          {...fieldA11y("phone", errors.phone, true)}
          {...form.register("phone")}
        />
      </FormField>
      <FormField
        id="password"
        label="Mot de passe"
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
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <Button type="submit" disabled={pending} className="h-12 w-full text-base font-semibold">
        {pending ? "Création du compte…" : "Créer mon compte"}
      </Button>
      <p className="text-muted-foreground text-xs">
        En créant un compte, vous acceptez la{" "}
        <Link href="/confidentialite" className="underline underline-offset-2">
          politique de confidentialité
        </Link>
        .
      </p>
      <p className="text-muted-foreground border-t pt-6 text-sm">
        Déjà un compte ?{" "}
        <Link href={signInHref} className="text-primary font-medium underline underline-offset-4">
          Se connecter
        </Link>
      </p>
    </form>
  );
}
