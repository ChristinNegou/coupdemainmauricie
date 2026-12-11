-- =============================================================================
-- Paiement complet à la réservation (prix fixe) + réservation sans compte.
-- Décision du propriétaire (voir DECISIONS.md, « Changement de modèle »).
-- =============================================================================

-- 1. Paiement unique du prix complet.
alter type public.payment_kind add value if not exists 'full';

-- 2. Le « dépôt » des services devient les frais d'annulation tardive.
alter table public.services rename column deposit_cents to late_cancel_fee_cents;

-- 3. Réservations : prix fixe, frais d'annulation figés, coordonnées du client.
alter table public.bookings rename column estimate_cents to price_cents;
alter table public.bookings rename column deposit_cents to late_cancel_fee_cents;
alter table public.bookings alter column client_id drop not null;

alter table public.bookings
  add column contact_name text not null check (length(btrim(contact_name)) between 2 and 120),
  add column contact_email text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add column contact_phone text not null check (length(btrim(contact_phone)) between 7 and 30);

create index bookings_contact_email_idx on public.bookings (lower(contact_email));

-- 4. Nouvelle signature de create_pending_booking.
drop function public.create_pending_booking(
  uuid, uuid, date, time, numeric, integer, text, text, text, text, text, text, integer, integer, jsonb
);

create function public.create_pending_booking(
  p_client_id uuid, -- NULL pour une réservation sans compte
  p_contact_name text,
  p_contact_email text,
  p_contact_phone text,
  p_service_id uuid,
  p_scheduled_date date,
  p_start_time time,
  p_estimated_hours numeric,
  p_workers integer,
  p_address_from text,
  p_address_to text,
  p_city text,
  p_postal_code text,
  p_access_notes text,
  p_description text,
  p_price_cents integer,
  p_late_cancel_fee_cents integer,
  p_rate_snapshot jsonb
)
returns table (id uuid, booking_number text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max integer;
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('booking-day:' || p_scheduled_date::text, 0));

  if exists (select 1 from public.blackout_dates d where d.date = p_scheduled_date) then
    raise exception 'date_unavailable';
  end if;

  select r.max_bookings_per_day into v_max
  from public.availability_rules r
  where r.weekday = extract(dow from p_scheduled_date)::smallint;

  if v_max is null then
    raise exception 'date_unavailable';
  end if;

  select count(*) into v_count
  from public.bookings b
  where b.scheduled_date = p_scheduled_date
    and public.booking_counts_toward_capacity(b.status, b.created_at);

  if v_count >= v_max then
    raise exception 'day_full';
  end if;

  return query
    insert into public.bookings (
      client_id, contact_name, contact_email, contact_phone,
      service_id, status, scheduled_date, start_time, estimated_hours, workers,
      address_from, address_to, city, postal_code, access_notes, description,
      price_cents, late_cancel_fee_cents, rate_snapshot
    )
    values (
      p_client_id, btrim(p_contact_name), lower(btrim(p_contact_email)), btrim(p_contact_phone),
      p_service_id, 'pending_payment', p_scheduled_date, p_start_time,
      p_estimated_hours, p_workers, btrim(p_address_from), nullif(btrim(p_address_to), ''),
      btrim(p_city), btrim(p_postal_code), nullif(btrim(p_access_notes), ''),
      nullif(btrim(p_description), ''), p_price_cents, p_late_cancel_fee_cents, p_rate_snapshot
    )
    returning bookings.id, bookings.booking_number;
end;
$$;

revoke execute on function public.create_pending_booking(
  uuid, text, text, text, uuid, date, time, numeric, integer, text, text, text, text, text, text, integer, integer, jsonb
) from public, anon, authenticated;
grant execute on function public.create_pending_booking(
  uuid, text, text, text, uuid, date, time, numeric, integer, text, text, text, text, text, text, integer, integer, jsonb
) to service_role;
