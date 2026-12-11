"use client";

import { useState, useTransition } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

import type { ActionResult } from "@/lib/action-result";

/**
 * Relie un formulaire React Hook Form (validation Zod côté client) à une action
 * serveur (qui revalide avec Zod). Gère l'état d'envoi, les erreurs et le succès.
 */
export function useActionForm<T extends FieldValues>(
  form: UseFormReturn<T>,
  action: (values: T) => Promise<ActionResult<Extract<keyof T, string>> | void>,
) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const onSubmit = form.handleSubmit((values) => {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await action(values);
      if (!result) return; // l'action a redirigé
      if (result.ok) {
        setSuccess(result.message ?? null);
        return;
      }
      setError(result.message);
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
        const first = (messages as string[] | undefined)?.[0];
        if (first) form.setError(field as Path<T>, { message: first });
      }
    });
  });

  return { onSubmit, pending, error, success };
}
