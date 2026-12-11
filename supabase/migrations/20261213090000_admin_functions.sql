-- =============================================================================
-- Phase 7 — fonctions d'administration
-- =============================================================================

-- Reprogrammer une réservation : même verrou et même contrôle de capacité que la
-- création ; la réservation elle-même n'est pas comptée deux fois.
create function public.reschedule_booking(
  p_booking_id uuid,
  p_scheduled_date date,
  p_start_time time
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.booking_status;
  v_max integer;
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('booking-day:' || p_scheduled_date::text, 0));

  select b.status into v_status from public.bookings b where b.id = p_booking_id for update;
  if v_status is null then
    raise exception 'booking_not_found';
  end if;
  if v_status not in ('requested', 'confirmed') then
    raise exception 'invalid_status';
  end if;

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
    and b.id <> p_booking_id
    and public.booking_counts_toward_capacity(b.status, b.created_at);
  if v_count >= v_max then
    raise exception 'day_full';
  end if;

  update public.bookings
  set scheduled_date = p_scheduled_date, start_time = p_start_time
  where id = p_booking_id;
end;
$$;

revoke execute on function public.reschedule_booking(uuid, date, time) from public, anon, authenticated;
grant execute on function public.reschedule_booking(uuid, date, time) to service_role;

-- Recherche et filtres de la liste des réservations
create index bookings_contact_name_idx on public.bookings (lower(contact_name));
create index payments_created_at_idx on public.payments (created_at);
