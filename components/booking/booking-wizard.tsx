"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useForm, useWatch, type Path, type Resolver } from "react-hook-form";

import { attachBookingPhotos, createBooking } from "@/app/(public)/reserver/actions";
import { DatePicker } from "@/components/booking/date-picker";
import { FormAlert, FormField, fieldA11y } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AvailabilityContext, OpeningRule } from "@/lib/availability";
import {
  formatCents,
  formatCentsExact,
  formatHours,
  formatLongDate,
  formatMinutes,
  formatRate,
  formatTime,
} from "@/lib/format";
import { computeEstimate, type RateSnapshot } from "@/lib/pricing";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  buildBookingSchema,
  MAX_ESTIMATED_HOURS,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS,
  PHOTO_TYPES,
  type BookingInput,
} from "@/lib/validation/booking";

// -----------------------------------------------------------------------------
// Types reçus du serveur
// -----------------------------------------------------------------------------
export type WizardService = {
  slug: string;
  name: string;
  description: string;
  rates: RateSnapshot;
  maxWorkers: number;
  requiresTwoAddresses: boolean;
};

export type WizardSettings = {
  taxesEnabled: boolean;
  gstRate: number;
  qstRate: number;
  travelFeeCents: number;
  cancellationHours: number;
  minNoticeHours: number;
  horizonDays: number;
};

export type WizardUser = {
  fullName: string | null;
  email: string | null;
  phone: string | null;
} | null;

type Props = {
  services: WizardService[];
  settings: WizardSettings;
  availability: { rules: OpeningRule[]; blackouts: string[]; bookedCounts: Record<string, number> };
  user: WizardUser;
};

// -----------------------------------------------------------------------------
// Étapes (MANUEL §7.2)
// -----------------------------------------------------------------------------
const STEPS = [
  { id: "service", title: "Service", fields: ["serviceSlug"] },
  {
    id: "details",
    title: "Détails",
    fields: ["workers", "estimatedHours", "description", "photos"],
  },
  {
    id: "lieu",
    title: "Lieu",
    fields: ["addressFrom", "addressTo", "city", "postalCode", "floor", "elevator", "parking"],
  },
  { id: "date", title: "Date et heure", fields: ["date", "startTime"] },
  {
    id: "coordonnees",
    title: "Coordonnées",
    fields: ["contactName", "contactEmail", "contactPhone"],
  },
  { id: "recap", title: "Récapitulatif", fields: ["acceptTerms"] },
] as const satisfies readonly {
  id: string;
  title: string;
  fields: readonly (keyof BookingInput)[];
}[];

const STORAGE_KEY = "reservation-v1";

const EMPTY: BookingInput = {
  serviceSlug: "",
  workers: 1,
  estimatedHours: 2,
  description: "",
  addressFrom: "",
  addressTo: "",
  city: "Trois-Rivières",
  postalCode: "",
  floor: "",
  elevator: "",
  parking: "",
  date: "",
  startTime: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  acceptTerms: false,
  photos: [],
};

export function clearSavedBooking() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* stockage indisponible */
  }
}

const noopSubscribe = () => () => {};

/**
 * Le formulaire dépend de sessionStorage et de l'heure actuelle : il est rendu
 * uniquement dans le navigateur (évite tout écart d'hydratation).
 */
export function BookingWizard(props: Props) {
  const isClient = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  if (!isClient) return <WizardPlaceholder />;
  return <Wizard {...props} />;
}

/** Espace réservé de la même hauteur que la 1re étape : évite les sauts de mise en page. */
export function WizardPlaceholder() {
  return (
    <div className="min-h-[46rem]" aria-busy="true">
      <p className="text-muted-foreground">Chargement du formulaire…</p>
    </div>
  );
}

/** Valeurs de départ : progression sauvegardée + pré-remplissage du calculateur (?service=…). */
function initialState(
  servicesBySlug: Map<string, WizardService>,
  searchParams: URLSearchParams,
  user: WizardUser,
): { values: BookingInput; step: number } {
  let saved: { values?: Partial<BookingInput>; step?: number } = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    /* ignoré */
  }
  const values: BookingInput = { ...EMPTY, ...saved.values, photos: [], acceptTerms: false };
  // Client connecté : coordonnées pré-remplies depuis son profil (modifiables).
  if (user) {
    values.contactName ||= user.fullName ?? "";
    values.contactEmail ||= user.email ?? "";
    values.contactPhone ||= user.phone ?? "";
  }
  let step = Math.min(Math.max(Number(saved.step) || 0, 0), STEPS.length - 1);

  const fromQuery = searchParams.get("service");
  const qService = fromQuery ? servicesBySlug.get(fromQuery) : undefined;
  if (qService && qService.slug !== saved.values?.serviceSlug) {
    values.serviceSlug = qService.slug;
    const w = Number(searchParams.get("travailleurs"));
    const h = Number(searchParams.get("heures"));
    values.workers =
      Number.isInteger(w) && w >= 1 && w <= qService.maxWorkers
        ? w
        : qService.rates.includedWorkers;
    values.estimatedHours =
      Number.isFinite(h) && h >= qService.rates.minHours && h <= MAX_ESTIMATED_HOURS
        ? Math.round(h * 2) / 2
        : Math.max(qService.rates.minHours, 2);
    values.date = "";
    values.startTime = "";
    step = 1;
  }
  if (values.serviceSlug && !servicesBySlug.has(values.serviceSlug)) {
    values.serviceSlug = "";
    step = 0;
  }
  if (!values.serviceSlug) step = 0;
  return { values, step };
}

function Wizard({ services, settings, availability, user }: Props) {
  const searchParams = useSearchParams();
  const [files, setFiles] = useState<File[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [now] = useState(() => new Date());

  const servicesBySlug = useMemo(() => new Map(services.map((s) => [s.slug, s])), [services]);
  const [initial] = useState(() =>
    initialState(servicesBySlug, new URLSearchParams(searchParams), user),
  );
  const [stepIndex, setStepIndex] = useState(initial.step);

  // Le schéma dépend du service choisi (minimum d'heures, travailleurs, 2 adresses).
  const resolver: Resolver<BookingInput> = (values, context, options) => {
    const svc = servicesBySlug.get(values.serviceSlug);
    const schema = buildBookingSchema(
      svc
        ? {
            slug: svc.slug,
            minHours: svc.rates.minHours,
            maxWorkers: svc.maxWorkers,
            requiresTwoAddresses: svc.requiresTwoAddresses,
          }
        : null,
    );
    return zodResolver(schema)(values, context, options) as ReturnType<Resolver<BookingInput>>;
  };

  const form = useForm<BookingInput>({
    resolver,
    defaultValues: initial.values,
    mode: "onTouched",
  });
  const { register, control, setValue, trigger, getValues, formState, setError } = form;
  const errors = formState.errors;
  const values = useWatch({ control }) as BookingInput;
  const service = servicesBySlug.get(values.serviceSlug) ?? null;
  const step = STEPS[stepIndex];

  // Sauvegarde de la progression (MANUEL §7.2).
  useEffect(() => {
    try {
      const { photos: _p, acceptTerms: _a, ...rest } = values;
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ values: rest, step: stepIndex }));
    } catch {
      /* ignoré */
    }
  }, [values, stepIndex]);

  const ctx: AvailabilityContext = {
    now,
    rules: availability.rules,
    blackouts: new Set(availability.blackouts),
    bookedCounts: new Map(Object.entries(availability.bookedCounts)),
    minNoticeHours: settings.minNoticeHours,
    horizonDays: settings.horizonDays,
    estimatedHours: Number(values.estimatedHours) || 1,
  };

  const goTo = (index: number) => {
    setStepIndex(index);
    setServerError(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const next = async () => {
    const ok = await trigger(step.fields as unknown as Path<BookingInput>[], { shouldFocus: true });
    if (!ok) return;
    goTo(Math.min(stepIndex + 1, STEPS.length - 1));
  };

  const chooseService = (slug: string) => {
    const svc = servicesBySlug.get(slug);
    if (!svc) return;
    setValue("serviceSlug", slug, { shouldValidate: true });
    setValue(
      "workers",
      Math.min(Math.max(getValues("workers"), svc.rates.includedWorkers), svc.maxWorkers),
    );
    setValue(
      "estimatedHours",
      Math.max(svc.rates.minHours, Number(getValues("estimatedHours")) || 2),
    );
    if (!svc.requiresTwoAddresses) setValue("addressTo", "");
    setValue("startTime", "");
  };

  const onPhotos = (list: FileList | null) => {
    if (!list) return;
    const merged = [...files, ...Array.from(list)].slice(0, MAX_PHOTOS);
    setFiles(merged);
    setValue(
      "photos",
      merged.map((f) => ({
        name: f.name,
        type: f.type as (typeof PHOTO_TYPES)[number],
        size: f.size,
      })),
      { shouldValidate: true },
    );
  };
  const removePhoto = (i: number) => {
    const merged = files.filter((_, j) => j !== i);
    setFiles(merged);
    setValue(
      "photos",
      merged.map((f) => ({
        name: f.name,
        type: f.type as (typeof PHOTO_TYPES)[number],
        size: f.size,
      })),
      { shouldValidate: true },
    );
  };

  const onValid = (data: BookingInput) => {
    setServerError(null);
    startSubmit(async () => {
      const result = await createBooking(data);
      if (!result.ok) {
        setServerError(result.message);
        for (const [field, msgs] of Object.entries(result.fieldErrors ?? {})) {
          if (msgs?.[0]) setError(field as Path<BookingInput>, { message: msgs[0] });
        }
        if (result.step === "date") {
          setValue("startTime", "");
          goTo(STEPS.findIndex((s) => s.id === "date"));
        }
        return;
      }
      // Photos : envoyées directement dans le stockage privé (URL signées).
      if (result.uploads.length && files.length) {
        const supabase = createBrowserSupabase();
        const uploaded: string[] = [];
        await Promise.all(
          result.uploads.map(async (target, i) => {
            const file = files[i];
            if (!file) return;
            const { error } = await supabase.storage
              .from("booking-photos")
              .uploadToSignedUrl(target.path, target.token, file, { contentType: file.type });
            if (!error) uploaded.push(target.path);
          }),
        );
        if (uploaded.length) await attachBookingPhotos(result.bookingId, uploaded);
      }
      window.location.assign(result.checkoutUrl);
    });
  };

  const estimate =
    service && Number(values.estimatedHours) >= service.rates.minHours && values.workers >= 1
      ? computeEstimate({
          estimatedHours: Number(values.estimatedHours),
          workers: Number(values.workers),
          rates: service.rates,
          travelFeeCents: settings.travelFeeCents,
          tax: settings,
        })
      : null;

  const paymentCancelled = searchParams.get("paiement") === "annule";

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
      <div>
        {/* Progression : vraie séquence, donc numérotée */}
        <ol
          className="mb-8 flex flex-wrap gap-x-4 gap-y-2 text-sm"
          aria-label="Étapes de la réservation"
        >
          {STEPS.map((s, i) => (
            <li
              key={s.id}
              aria-current={i === stepIndex ? "step" : undefined}
              className="flex items-center gap-2"
            >
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full text-xs font-bold tabular-nums",
                  i < stepIndex && "bg-primary/15 text-primary",
                  i === stepIndex && "bg-primary text-primary-foreground",
                  i > stepIndex && "bg-muted text-muted-foreground",
                )}
              >
                {i + 1}
              </span>
              <span
                className={cn(i === stepIndex ? "text-ink font-semibold" : "text-muted-foreground")}
              >
                {s.title}
              </span>
            </li>
          ))}
        </ol>

        {paymentCancelled && stepIndex === STEPS.length - 1 ? (
          <div className="mb-6">
            <FormAlert tone="error">
              Le paiement a été annulé. Votre réservation n&apos;est pas confirmée : vous pouvez
              réessayer.
            </FormAlert>
          </div>
        ) : null}

        <div>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-ink mb-6 text-3xl font-extrabold outline-none"
          >
            {step.title}
          </h2>

          {step.id === "service" ? (
            <fieldset>
              <legend className="sr-only">Choisissez un service</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {services.map((s) => {
                  const selected = s.slug === values.serviceSlug;
                  return (
                    <label
                      key={s.slug}
                      className={cn(
                        "has-focus-visible:ring-ring/50 cursor-pointer rounded-xl border p-4 has-focus-visible:ring-3",
                        selected
                          ? "border-primary bg-primary/5 ring-primary ring-1"
                          : "hover:bg-muted",
                      )}
                    >
                      <input
                        type="radio"
                        name="service"
                        value={s.slug}
                        checked={selected}
                        onChange={() => chooseService(s.slug)}
                        className="sr-only"
                      />
                      <span className="text-ink block text-lg font-bold">{s.name}</span>
                      <span className="text-ink block text-2xl font-extrabold [font-stretch:75%] tabular-nums">
                        {formatCents(s.rates.baseRateCents)}/h
                      </span>
                      <span className="text-muted-foreground block text-sm">
                        Minimum {formatHours(s.rates.minHours)}
                      </span>
                    </label>
                  );
                })}
              </div>
              {errors.serviceSlug ? (
                <p className="text-destructive mt-2 text-sm">{errors.serviceSlug.message}</p>
              ) : null}
            </fieldset>
          ) : null}

          {step.id === "details" && service ? (
            <div className="space-y-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <FormField
                  id="workers"
                  label="Nombre de travailleurs"
                  hint={`${service.rates.includedWorkers} inclus dans le taux de base, ${service.maxWorkers} au maximum.`}
                  error={errors.workers?.message}
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={service.maxWorkers}
                    className="h-11 text-base"
                    {...fieldA11y("workers", errors.workers, true)}
                    {...register("workers", { valueAsNumber: true })}
                  />
                </FormField>
                <FormField
                  id="estimatedHours"
                  label="Heures estimées"
                  hint={`Minimum ${formatHours(service.rates.minHours)}, par tranches de 30 min.`}
                  error={errors.estimatedHours?.message}
                >
                  <Input
                    type="number"
                    inputMode="decimal"
                    step={0.5}
                    min={service.rates.minHours}
                    max={MAX_ESTIMATED_HOURS}
                    className="h-11 text-base"
                    {...fieldA11y("estimatedHours", errors.estimatedHours, true)}
                    {...register("estimatedHours", { valueAsNumber: true })}
                  />
                </FormField>
              </div>
              <FormField
                id="description"
                label="Description du travail (facultatif)"
                hint="Volume à déplacer, pièces à nettoyer, objets lourds, etc."
                error={errors.description?.message}
              >
                <Textarea
                  rows={4}
                  className="text-base"
                  {...fieldA11y("description", errors.description, true)}
                  {...register("description")}
                />
              </FormField>
              <div>
                <p className="text-ink text-sm font-semibold">Photos (facultatif)</p>
                <p id="photos-hint" className="text-muted-foreground mt-1 text-sm">
                  Jusqu&apos;à {MAX_PHOTOS} photos de {MAX_PHOTO_BYTES / 1024 / 1024} Mo chacune
                  (JPEG, PNG, WebP, HEIC).
                </p>
                {files.length ? (
                  <ul className="mt-3 space-y-2">
                    {files.map((f, i) => (
                      <li
                        key={`${f.name}-${i}`}
                        className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
                      >
                        <span className="truncate">{f.name}</span>
                        <button
                          type="button"
                          onClick={() => removePhoto(i)}
                          className="text-muted-foreground hover:text-ink shrink-0 rounded p-1"
                          aria-label={`Retirer ${f.name}`}
                        >
                          <X aria-hidden="true" className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {files.length < MAX_PHOTOS ? (
                  <label className="text-primary hover:bg-muted mt-3 inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-semibold has-focus-visible:ring-3">
                    <ImagePlus aria-hidden="true" className="size-4" />
                    Ajouter des photos
                    <input
                      type="file"
                      accept={PHOTO_TYPES.join(",")}
                      multiple
                      className="sr-only"
                      aria-describedby="photos-hint"
                      onChange={(e) => {
                        onPhotos(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                ) : null}
                {errors.photos ? (
                  <p className="text-destructive mt-2 text-sm">
                    {errors.photos.message ??
                      (Array.isArray(errors.photos)
                        ? (errors.photos.find((e) => e)?.size?.message ??
                          errors.photos.find((e) => e)?.type?.message)
                        : null)}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {step.id === "lieu" && service ? (
            <div className="space-y-6">
              <FormField
                id="addressFrom"
                label={service.requiresTwoAddresses ? "Adresse de départ" : "Adresse des travaux"}
                error={errors.addressFrom?.message}
              >
                <Input
                  autoComplete="street-address"
                  className="h-11 text-base"
                  {...fieldA11y("addressFrom", errors.addressFrom)}
                  {...register("addressFrom")}
                />
              </FormField>
              {service.requiresTwoAddresses ? (
                <FormField
                  id="addressTo"
                  label="Adresse d'arrivée"
                  error={errors.addressTo?.message}
                >
                  <Input
                    className="h-11 text-base"
                    {...fieldA11y("addressTo", errors.addressTo)}
                    {...register("addressTo")}
                  />
                </FormField>
              ) : null}
              <div className="grid gap-6 sm:grid-cols-2">
                <FormField id="city" label="Ville" error={errors.city?.message}>
                  <Input
                    autoComplete="address-level2"
                    className="h-11 text-base"
                    {...fieldA11y("city", errors.city)}
                    {...register("city")}
                  />
                </FormField>
                <FormField id="postalCode" label="Code postal" error={errors.postalCode?.message}>
                  <Input
                    autoComplete="postal-code"
                    className="h-11 text-base uppercase"
                    {...fieldA11y("postalCode", errors.postalCode)}
                    {...register("postalCode")}
                  />
                </FormField>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <FormField
                  id="floor"
                  label="Étage (facultatif)"
                  hint="Ex. 2e, sous-sol"
                  error={errors.floor?.message}
                >
                  <Input
                    className="h-11 text-base"
                    {...fieldA11y("floor", errors.floor, true)}
                    {...register("floor")}
                  />
                </FormField>
                <FormField id="elevator" label="Ascenseur" error={errors.elevator?.message}>
                  <select
                    className="border-input bg-background focus-visible:ring-ring/50 h-11 w-full rounded-lg border px-3 text-base outline-none focus-visible:ring-3"
                    {...fieldA11y("elevator", errors.elevator)}
                    {...register("elevator")}
                  >
                    <option value="">Non précisé</option>
                    <option value="oui">Oui</option>
                    <option value="non">Non</option>
                  </select>
                </FormField>
              </div>
              <FormField
                id="parking"
                label="Stationnement (facultatif)"
                hint="Où garer le camion ou le véhicule ? Restrictions particulières ?"
                error={errors.parking?.message}
              >
                <Input
                  className="h-11 text-base"
                  {...fieldA11y("parking", errors.parking, true)}
                  {...register("parking")}
                />
              </FormField>
            </div>
          ) : null}

          {step.id === "date" ? (
            <DatePicker
              ctx={ctx}
              date={values.date}
              time={values.startTime}
              onDateChange={(d) => {
                setValue("date", d, { shouldValidate: true });
                setValue("startTime", "");
              }}
              onTimeChange={(t) => setValue("startTime", t, { shouldValidate: true })}
              dateError={errors.date?.message}
              timeError={errors.startTime?.message}
            />
          ) : null}

          {step.id === "coordonnees" ? (
            <div className="space-y-6">
              {user ? null : (
                <p className="text-muted-foreground text-sm">
                  Aucun compte nécessaire. Vous avez déjà un compte ?{" "}
                  <Link
                    href={`/connexion?suivant=${encodeURIComponent("/reserver")}`}
                    className="text-primary underline underline-offset-4"
                  >
                    Connectez-vous
                  </Link>{" "}
                  pour retrouver vos réservations dans votre espace.
                </p>
              )}
              <FormField id="contactName" label="Nom complet" error={errors.contactName?.message}>
                <Input
                  autoComplete="name"
                  className="h-11 text-base"
                  {...fieldA11y("contactName", errors.contactName)}
                  {...register("contactName")}
                />
              </FormField>
              <div className="grid gap-6 sm:grid-cols-2">
                <FormField
                  id="contactEmail"
                  label="Courriel"
                  hint="Pour le reçu et la confirmation du rendez-vous."
                  error={errors.contactEmail?.message}
                >
                  <Input
                    type="email"
                    autoComplete="email"
                    className="h-11 text-base"
                    {...fieldA11y("contactEmail", errors.contactEmail, true)}
                    {...register("contactEmail")}
                  />
                </FormField>
                <FormField
                  id="contactPhone"
                  label="Téléphone"
                  hint="Pour vous joindre le jour du rendez-vous."
                  error={errors.contactPhone?.message}
                >
                  <Input
                    type="tel"
                    autoComplete="tel"
                    className="h-11 text-base"
                    {...fieldA11y("contactPhone", errors.contactPhone, true)}
                    {...register("contactPhone")}
                  />
                </FormField>
              </div>
            </div>
          ) : null}

          {step.id === "recap" && service ? (
            <div className="space-y-6">
              <dl className="grid gap-x-6 gap-y-3 rounded-xl border p-5 sm:grid-cols-2">
                <Summary label="Service">{service.name}</Summary>
                <Summary label="Travailleurs">{values.workers}</Summary>
                <Summary label="Date">{values.date ? formatLongDate(values.date) : "—"}</Summary>
                <Summary label="Heure d'arrivée">
                  {values.startTime ? formatTime(values.startTime) : "—"}
                </Summary>
                <Summary label={service.requiresTwoAddresses ? "Départ" : "Adresse"}>
                  {values.addressFrom}, {values.city} {values.postalCode}
                </Summary>
                {service.requiresTwoAddresses ? (
                  <Summary label="Arrivée">{values.addressTo}</Summary>
                ) : null}
                {files.length ? <Summary label="Photos">{files.length}</Summary> : null}
              </dl>

              {estimate ? (
                <dl className="space-y-2 text-sm tabular-nums">
                  <Row
                    label={`Main-d'œuvre estimée (${formatMinutes(estimate.billableMinutes)} × ${formatCentsExact(estimate.hourlyRateCents)}/h)`}
                  >
                    {formatCentsExact(estimate.laborCents)}
                  </Row>
                  {estimate.travelFeeCents > 0 ? (
                    <Row label="Frais de déplacement">
                      {formatCentsExact(estimate.travelFeeCents)}
                    </Row>
                  ) : null}
                  <Row label="Sous-total">{formatCentsExact(estimate.subtotalCents)}</Row>
                  {settings.taxesEnabled ? (
                    <>
                      <Row label={`TPS (${formatRate(settings.gstRate)})`}>
                        {formatCentsExact(estimate.gstCents)}
                      </Row>
                      <Row label={`TVQ (${formatRate(settings.qstRate)})`}>
                        {formatCentsExact(estimate.qstCents)}
                      </Row>
                    </>
                  ) : (
                    <Row label="Taxes">Fournisseur non inscrit aux taxes</Row>
                  )}
                  <div className="flex items-baseline justify-between border-t pt-3">
                    <dt className="text-ink text-base font-bold">Total à payer maintenant</dt>
                    <dd className="text-primary text-3xl font-extrabold [font-stretch:75%]">
                      {formatCentsExact(estimate.totalCents)}
                    </dd>
                  </div>
                </dl>
              ) : null}

              <p className="bg-surface text-ink rounded-lg p-4 text-sm">
                <strong>Prix fixe :</strong> vous payez maintenant{" "}
                {formatHours(Number(values.estimatedHours))} de travail pour {values.workers}{" "}
                travailleur{Number(values.workers) > 1 ? "s" : ""}. Ce montant est final : il
                n&apos;y aura rien d&apos;autre à payer. Remboursement complet si votre demande est
                refusée ou si vous annulez plus de {settings.cancellationHours} h avant le
                rendez-vous ; après ce délai, des frais de{" "}
                {formatCentsExact(service.rates.lateCancelFeeCents)} sont retenus.
              </p>

              <div>
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="accent-primary mt-0.5 size-5 shrink-0"
                    {...fieldA11y("acceptTerms", errors.acceptTerms)}
                    {...register("acceptTerms")}
                  />
                  <span className="text-ink">
                    J&apos;ai lu et j&apos;accepte les{" "}
                    <a
                      href="/conditions"
                      target="_blank"
                      rel="noopener"
                      className="text-primary underline underline-offset-4"
                    >
                      conditions de service
                    </a>
                    .
                  </span>
                </label>
                {errors.acceptTerms ? (
                  <p id="acceptTerms-error" className="text-destructive mt-2 text-sm">
                    {errors.acceptTerms.message}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {serverError ? (
            <div className="mt-6">
              <FormAlert tone="error">{serverError}</FormAlert>
            </div>
          ) : null}

          <div className="mt-10 flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-between">
            {stepIndex > 0 ? (
              <Button
                type="button"
                variant="outline"
                className="h-12 px-6 text-base"
                onClick={() => goTo(stepIndex - 1)}
                disabled={submitting}
              >
                Retour
              </Button>
            ) : (
              <span />
            )}
            {step.id === "recap" ? (
              <Button
                type="button"
                className="h-12 px-6 text-base font-semibold"
                onClick={() => void form.handleSubmit(onValid)()}
                disabled={submitting || !estimate}
              >
                {submitting
                  ? "Préparation du paiement…"
                  : `Payer ${estimate ? formatCentsExact(estimate.totalCents) : ""}`}
              </Button>
            ) : (
              <Button
                type="button"
                className="h-12 px-6 text-base font-semibold"
                onClick={next}
                disabled={step.id === "service" && !service}
              >
                Continuer
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Résumé latéral (écrans larges) */}
      <aside className="hidden lg:block" aria-label="Résumé de l'estimation">
        <div className="bg-surface sticky top-24 rounded-xl p-5">
          <p className="text-ink font-bold">{service?.name ?? "Aucun service choisi"}</p>
          {service && estimate ? (
            <>
              <p className="text-muted-foreground mt-1 text-sm">
                {values.workers} travailleur{Number(values.workers) > 1 ? "s" : ""} —{" "}
                {formatMinutes(estimate.billableMinutes)}
              </p>
              <p className="text-ink mt-4 text-sm">Prix total</p>
              <p className="text-ink text-3xl font-extrabold [font-stretch:75%] tabular-nums">
                {formatCentsExact(estimate.totalCents)}
              </p>
              <p className="text-muted-foreground mt-2 text-sm">
                Prix fixe, payé à la réservation.
              </p>
            </>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function Summary({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-ink font-medium">{children}</dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-ink font-medium">{children}</dd>
    </div>
  );
}
