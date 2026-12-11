-- Les champs facultatifs (adresse d'arrivée, accès, description) arrivent en chaîne
-- vide depuis le serveur : on les enregistre en NULL.
create or replace function public.create_pending_booking(
  p_client_id uuid,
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
  p_estimate_cents integer,
  p_deposit_cents integer,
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
      client_id, service_id, status, scheduled_date, start_time, estimated_hours, workers,
      address_from, address_to, city, postal_code, access_notes, description,
      estimate_cents, deposit_cents, rate_snapshot
    )
    values (
      p_client_id, p_service_id, 'pending_payment', p_scheduled_date, p_start_time,
      p_estimated_hours, p_workers, btrim(p_address_from), nullif(btrim(p_address_to), ''),
      btrim(p_city), btrim(p_postal_code), nullif(btrim(p_access_notes), ''),
      nullif(btrim(p_description), ''), p_estimate_cents, p_deposit_cents, p_rate_snapshot
    )
    returning bookings.id, bookings.booking_number;
end;
$$;
