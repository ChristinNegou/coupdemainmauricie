"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert, FormField as Field, fieldA11y } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { contactSchema, type ContactInput } from "@/lib/validation/contact";

import { sendContactMessage } from "./actions";

export function ContactForm() {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", phone: "", message: "", website: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await sendContactMessage(values);
      if (result.ok) {
        reset();
        setSent(true);
        return;
      }
      setServerError(result.message);
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
        if (messages?.[0]) setError(field as keyof ContactInput, { message: messages[0] });
      }
    });
  });

  if (sent) {
    return (
      <div role="status" className="bg-surface rounded-xl p-6">
        <CircleCheck aria-hidden="true" className="text-primary size-8" />
        <h2 className="text-ink mt-3 text-2xl font-extrabold">Message envoyé</h2>
        <p className="text-muted-foreground mt-2">
          Nous vous répondrons par courriel dès que possible.
        </p>
        <Button variant="outline" className="mt-4 h-10" onClick={() => setSent(false)}>
          Écrire un autre message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Field id="name" label="Nom" error={errors.name?.message}>
        <Input
          autoComplete="name"
          className="h-11 text-base"
          {...fieldA11y("name", errors.name)}
          {...register("name")}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="email" label="Courriel" error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            className="h-11 text-base"
            {...fieldA11y("email", errors.email)}
            {...register("email")}
          />
        </Field>
        <Field id="phone" label="Téléphone (facultatif)" error={errors.phone?.message}>
          <Input
            type="tel"
            autoComplete="tel"
            className="h-11 text-base"
            {...fieldA11y("phone", errors.phone)}
            {...register("phone")}
          />
        </Field>
      </div>
      <Field id="message" label="Message" error={errors.message?.message}>
        <Textarea
          rows={6}
          className="text-base"
          {...fieldA11y("message", errors.message)}
          {...register("message")}
        />
      </Field>

      {/* Piège à robots : invisible pour les humains et les lecteurs d'écran */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Ne pas remplir ce champ</label>
        <input id="website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}

      <Button
        type="submit"
        disabled={pending}
        className="h-12 w-full px-6 text-base font-semibold sm:w-auto"
      >
        {pending ? "Envoi en cours…" : "Envoyer le message"}
      </Button>
      <p className="text-muted-foreground text-xs">
        Vos coordonnées servent uniquement à vous répondre. Voir la{" "}
        <a href="/confidentialite" className="underline underline-offset-2">
          politique de confidentialité
        </a>
        .
      </p>
    </form>
  );
}
