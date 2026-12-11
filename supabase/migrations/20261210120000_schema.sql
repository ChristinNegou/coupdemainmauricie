-- =============================================================================
-- Coup de Main Mauricie — schéma de base (MANUEL §5)
-- Montants en cents (entiers), devise CAD. Fuseau métier : America/Toronto.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Types énumérés
-- -----------------------------------------------------------------------------
create type public.user_role as enum ('client', 'admin');

create type public.language_code as enum ('fr', 'en');

-- Cycle de vie d'une réservation (MANUEL §6)
create type public.booking_status as enum (
  'pending_payment',
  'requested',
  'confirmed',
  'rejected',
  'in_progress',
  'completed',
  'payment_due',
  'paid',
  'cancelled',
  'expired'
);

create type public.payment_kind as enum ('deposit', 'balance', 'refund');

create type public.payment_status as enum ('pending', 'succeeded', 'failed', 'refunded');

-- -----------------------------------------------------------------------------
-- Trigger générique updated_at
-- -----------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles (1-1 avec auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'client',
  full_name text,
  email text,
  phone text,
  stripe_customer_id text unique,
  default_payment_method_id text,
  preferred_language public.language_code not null default 'fr',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.profiles.email is
  'Copie de auth.users.email, synchronisée par trigger (affichage admin, courriels).';

-- -----------------------------------------------------------------------------
-- services
-- -----------------------------------------------------------------------------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_fr text not null,
  name_en text,
  description_fr text not null default '',
  description_en text,
  image_url text,
  base_rate_cents integer not null check (base_rate_cents >= 0),
  included_workers integer not null default 1 check (included_workers >= 1),
  extra_worker_rate_cents integer not null default 0 check (extra_worker_rate_cents >= 0),
  min_hours numeric(4, 2) not null check (min_hours > 0),
  increment_minutes integer not null default 15 check (increment_minutes > 0 and increment_minutes <= 60),
  deposit_cents integer not null default 0 check (deposit_cents >= 0),
  max_workers integer not null default 1,
  requires_two_addresses boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint services_max_workers_check check (max_workers >= included_workers)
);

-- -----------------------------------------------------------------------------
-- bookings
-- -----------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_number text not null unique, -- AAAA-NNNN, attribué par trigger
  client_id uuid not null references public.profiles (id) on delete restrict,
  service_id uuid not null references public.services (id) on delete restrict,
  status public.booking_status not null default 'pending_payment',
  scheduled_date date not null,
  start_time time not null,
  estimated_hours numeric(4, 2) not null check (estimated_hours > 0),
  workers integer not null check (workers >= 1),
  address_from text not null,
  address_to text,
  city text not null,
  postal_code text not null,
  access_notes text,
  description text,
  estimate_cents integer not null check (estimate_cents >= 0),
  deposit_cents integer not null check (deposit_cents >= 0),
  rate_snapshot jsonb not null,
  admin_notes text,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index bookings_client_id_idx on public.bookings (client_id);
create index bookings_service_id_idx on public.bookings (service_id);
create index bookings_status_idx on public.bookings (status);
create index bookings_scheduled_date_idx on public.bookings (scheduled_date);

-- -----------------------------------------------------------------------------
-- booking_photos (max 5 par réservation, appliqué par trigger)
-- -----------------------------------------------------------------------------
create table public.booking_photos (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index booking_photos_booking_id_idx on public.booking_photos (booking_id);

-- -----------------------------------------------------------------------------
-- time_entries (saisie des heures réelles par l'admin)
-- -----------------------------------------------------------------------------
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  break_minutes integer not null default 0 check (break_minutes >= 0),
  workers integer not null check (workers >= 1),
  entered_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint time_entries_period_check check (ended_at > started_at)
);

create index time_entries_booking_id_idx on public.time_entries (booking_id);
create index time_entries_entered_by_idx on public.time_entries (entered_by);

-- -----------------------------------------------------------------------------
-- invoices (une facture finale par réservation)
-- -----------------------------------------------------------------------------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings (id) on delete restrict,
  invoice_number text not null unique, -- F-AAAA-NNNN, séquentiel sans trou, attribué par trigger
  billable_minutes integer not null check (billable_minutes >= 0),
  hourly_rate_cents integer not null check (hourly_rate_cents >= 0),
  subtotal_cents integer not null check (subtotal_cents >= 0),
  travel_fee_cents integer not null default 0 check (travel_fee_cents >= 0),
  extras jsonb not null default '[]'::jsonb,
  gst_cents integer not null default 0 check (gst_cents >= 0),
  qst_cents integer not null default 0 check (qst_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  deposit_applied_cents integer not null default 0 check (deposit_applied_cents >= 0),
  balance_cents integer not null, -- peut être négatif (remboursement)
  pdf_path text,
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- payments
-- -----------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  invoice_id uuid references public.invoices (id) on delete set null,
  kind public.payment_kind not null,
  amount_cents integer not null check (amount_cents >= 0),
  stripe_payment_intent_id text,
  stripe_checkout_session_id text,
  stripe_refund_id text unique,
  status public.payment_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index payments_booking_id_idx on public.payments (booking_id);
create index payments_invoice_id_idx on public.payments (invoice_id);
create index payments_payment_intent_idx on public.payments (stripe_payment_intent_id);
create unique index payments_checkout_session_uidx
  on public.payments (stripe_checkout_session_id)
  where stripe_checkout_session_id is not null;

-- -----------------------------------------------------------------------------
-- availability_rules (weekday : 0 = dimanche … 6 = samedi, comme Date.getDay())
-- -----------------------------------------------------------------------------
create table public.availability_rules (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null unique check (weekday between 0 and 6),
  open_time time not null,
  close_time time not null,
  max_bookings_per_day integer not null default 4 check (max_bookings_per_day >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint availability_rules_hours_check check (close_time > open_time)
);

-- -----------------------------------------------------------------------------
-- blackout_dates
-- -----------------------------------------------------------------------------
create table public.blackout_dates (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- settings (une seule ligne, garantie par la colonne singleton)
-- -----------------------------------------------------------------------------
create table public.settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  business_name text not null,
  gst_number text,
  qst_number text,
  gst_rate numeric(6, 5) not null default 0.05 check (gst_rate >= 0 and gst_rate < 1),
  qst_rate numeric(6, 5) not null default 0.09975 check (qst_rate >= 0 and qst_rate < 1),
  taxes_enabled boolean not null default false,
  rbq_license_number text,
  plumbing_enabled boolean not null default false,
  travel_fee_cents integer not null default 0 check (travel_fee_cents >= 0),
  cancellation_hours integer not null default 48 check (cancellation_hours >= 0),
  min_notice_hours integer not null default 24 check (min_notice_hours >= 0),
  booking_horizon_days integer not null default 60 check (booking_horizon_days > 0),
  privacy_officer_name text,
  privacy_officer_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Taxes activées seulement si les deux numéros d'inscription sont fournis (MANUEL §2.3)
  constraint settings_taxes_require_numbers check (
    not taxes_enabled
    or (coalesce(btrim(gst_number), '') <> '' and coalesce(btrim(qst_number), '') <> '')
  )
);

-- -----------------------------------------------------------------------------
-- stripe_events (idempotence du webhook)
-- -----------------------------------------------------------------------------
create table public.stripe_events (
  id uuid primary key default gen_random_uuid(),
  stripe_event_id text not null unique,
  type text not null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- audit_log
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index audit_log_entity_idx on public.audit_log (entity, entity_id);
create index audit_log_actor_id_idx on public.audit_log (actor_id);
create index audit_log_created_at_idx on public.audit_log (created_at desc);

-- -----------------------------------------------------------------------------
-- document_counters (numérotation annuelle sans trou : réservations, factures)
-- Table interne : aucune politique RLS → accessible uniquement par service role
-- et par les fonctions security definer ci-dessous.
-- -----------------------------------------------------------------------------
create table public.document_counters (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('booking', 'invoice')),
  year integer not null,
  last_value integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_counters_scope_year_key unique (scope, year)
);

-- -----------------------------------------------------------------------------
-- Triggers updated_at
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'services', 'bookings', 'booking_photos', 'time_entries',
    'invoices', 'payments', 'availability_rules', 'blackout_dates', 'settings',
    'stripe_events', 'audit_log', 'document_counters'
  ]
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end;
$$;
