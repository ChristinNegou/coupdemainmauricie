-- =============================================================================
-- Réservation (MANUEL §4 étape A, §7.2) : création atomique et capacité par jour.
-- =============================================================================

-- Une réservation occupe la capacité du jour sauf si elle est refusée, annulée,
-- expirée, ou en attente de paiement depuis plus de 30 minutes.
create function public.booking_counts_toward_capacity(p_status public.booking_status, p_created_at timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when p_status in ('rejected', 'cancelled', 'expired') then false
    when p_status = 'pending_payment' then p_created_at > now() - interval '30 minutes'
    else true
  end;
$$;

create index bookings_date_status_idx on public.bookings (scheduled_date, status);

-- -----------------------------------------------------------------------------
-- Nombre de réservations par jour (pour griser les jours complets dans le calendrier).
-- N'expose AUCUNE donnée personnelle : seulement des comptes par date.
-- -----------------------------------------------------------------------------
create function public.get_booked_counts(p_from date, p_to date)
returns table (day date, booked integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_to < p_from or p_to - p_from > 120 then
    raise exception 'Plage de dates invalide';
  end if;

  return query
    select b.scheduled_date, count(*)::integer
    from public.bookings b
    where b.scheduled_date between p_from and p_to
      and public.booking_counts_toward_capacity(b.status, b.created_at)
    group by b.scheduled_date;
end;
$$;

revoke execute on function public.get_booked_counts(date, date) from public;
grant execute on function public.get_booked_counts(date, date) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Création d'une réservation « pending_payment ».
-- Appelée UNIQUEMENT par le serveur (service role) après validation complète et
-- calcul des prix côté serveur. Le verrou par date empêche deux clients de prendre
-- la dernière place du même jour en même temps.
-- Erreurs : 'date_unavailable', 'day_full'.
-- -----------------------------------------------------------------------------
create function public.create_pending_booking(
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
      p_estimated_hours, p_workers, p_address_from, p_address_to, p_city, p_postal_code,
      p_access_notes, p_description, p_estimate_cents, p_deposit_cents, p_rate_snapshot
    )
    returning bookings.id, bookings.booking_number;
end;
$$;

revoke execute on function public.create_pending_booking(
  uuid, uuid, date, time, numeric, integer, text, text, text, text, text, text, integer, integer, jsonb
) from public, anon, authenticated;
grant execute on function public.create_pending_booking(
  uuid, uuid, date, time, numeric, integer, text, text, text, text, text, text, integer, integer, jsonb
) to service_role;

revoke execute on function public.booking_counts_toward_capacity(public.booking_status, timestamptz) from public, anon, authenticated;
grant execute on function public.booking_counts_toward_capacity(public.booking_status, timestamptz) to service_role;
