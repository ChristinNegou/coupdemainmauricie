"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";

import { FormAlert, FormField, fieldA11y } from "@/components/forms/form-field";
import { useActionForm } from "@/components/forms/use-action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AUTH_PATHS } from "@/lib/auth-paths";
import {
  magicLinkSchema,
  signInSchema,
  type MagicLinkInput,
  type SignInInput,
} from "@/lib/validation/auth";

import { sendMagicLink, signIn } from "../actions";

const LINK_ERROR = "Ce lien est invalide ou a expiré. Connectez-vous ou demandez un nouveau lien.";

export function SignInForms({ next: nextProp }: { next?: string } = {}) {
  const searchParams = useSearchParams();
  const next = nextProp ?? searchParams.get("suivant") ?? undefined;
  const linkError = searchParams.get("erreur") === "lien";

  const passwordForm = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const password = useActionForm(passwordForm, (v) => signIn(v, next));

  const magicForm = useForm<MagicLinkInput>({
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: "" },
  });
  const magic = useActionForm(magicForm, (v) => sendMagicLink(v, next));

  const pErr = passwordForm.formState.errors;
  const mErr = magicForm.formState.errors;
  const signUpHref = next
    ? `${AUTH_PATHS.signUp}?suivant=${encodeURIComponent(next)}`
    : AUTH_PATHS.signUp;

  return (
    <div className="space-y-10">
      {linkError ? <FormAlert tone="error">{LINK_ERROR}</FormAlert> : null}

      <form
        onSubmit={password.onSubmit}
        noValidate
        className="space-y-5"
        aria-labelledby="titre-mdp"
      >
        <h2 id="titre-mdp" className="sr-only">
          Connexion avec mot de passe
        </h2>
        <FormField id="email" label="Courriel" error={pErr.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            className="h-11 text-base"
            {...fieldA11y("email", pErr.email)}
            {...passwordForm.register("email")}
          />
        </FormField>
        <FormField id="password" label="Mot de passe" error={pErr.password?.message}>
          <Input
            type="password"
            autoComplete="current-password"
            className="h-11 text-base"
            {...fieldA11y("password", pErr.password)}
            {...passwordForm.register("password")}
          />
        </FormField>
        <p className="text-sm">
          <Link
            href={AUTH_PATHS.forgotPassword}
            className="text-primary underline underline-offset-4"
          >
            Mot de passe oublié ?
          </Link>
        </p>
        {password.error ? <FormAlert tone="error">{password.error}</FormAlert> : null}
        <Button
          type="submit"
          disabled={password.pending}
          className="h-12 w-full text-base font-semibold"
        >
          {password.pending ? "Connexion…" : "Se connecter"}
        </Button>
      </form>

      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="bg-border h-px flex-1" />
        <span className="text-muted-foreground text-sm">ou</span>
        <span className="bg-border h-px flex-1" />
      </div>

      <form onSubmit={magic.onSubmit} noValidate className="space-y-4" aria-labelledby="titre-lien">
        <h2 id="titre-lien" className="text-ink text-lg font-bold">
          Recevoir un lien de connexion
        </h2>
        <p className="text-muted-foreground text-sm">
          Sans mot de passe : un lien vous est envoyé par courriel.
        </p>
        <FormField id="magic-email" label="Courriel" error={mErr.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            className="h-11 text-base"
            {...fieldA11y("magic-email", mErr.email)}
            {...magicForm.register("email")}
          />
        </FormField>
        {magic.error ? <FormAlert tone="error">{magic.error}</FormAlert> : null}
        {magic.success ? <FormAlert tone="success">{magic.success}</FormAlert> : null}
        <Button
          type="submit"
          variant="outline"
          disabled={magic.pending}
          className="h-12 w-full text-base font-semibold"
        >
          {magic.pending ? "Envoi…" : "Envoyer le lien"}
        </Button>
      </form>

      <p className="text-muted-foreground border-t pt-6 text-sm">
        Pas encore de compte ?{" "}
        <Link href={signUpHref} className="text-primary font-medium underline underline-offset-4">
          Créer un compte
        </Link>
      </p>
    </div>
  );
}
