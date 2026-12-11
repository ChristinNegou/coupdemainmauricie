-- =============================================================================
-- Fonctions et triggers métier
-- =============================================================================

-- -----------------------------------------------------------------------------
-- is_admin() : utilisée par les politiques RLS (MANUEL §5)
-- security definer pour lire profiles sans déclencher la RLS (évite la récursion).
-- -----------------------------------------------------------------------------
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.deleted_at is null
  );
$$;

revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Création automatique du profil à l'inscription
-- Les métadonnées viennent de supabase.auth.signUp({ options: { data: {...} } }).
-- Le rôle n'est JAMAIS lu des métadonnées : toujours 'client'.
-- -----------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, phone, preferred_language)
  values (
    new.id,
    new.email,
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'phone'), ''),
    case when new.raw_user_meta_data ->> 'preferred_language' = 'en'
      then 'en'::public.language_code
      else 'fr'::public.language_code
    end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Garde profiles.email synchronisé si l'utilisateur change de courriel.
create function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_email_change() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Numérotation annuelle sans trou
-- Le compteur est verrouillé (UPDATE) dans la transaction de l'insertion :
-- si l'insertion échoue, le compteur est annulé aussi → aucun trou.
-- -----------------------------------------------------------------------------
create function public.next_document_number(p_scope text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_year integer := extract(year from (now() at time zone 'America/Toronto'))::integer;
  v_value integer;
begin
  insert into public.document_counters (scope, year, last_value)
  values (p_scope, v_year, 1)
  on conflict (scope, year)
    do update set last_value = public.document_counters.last_value + 1
  returning last_value into v_value;

  return v_value;
end;
$$;

revoke execute on function public.next_document_number(text) from public, anon, authenticated;

create function public.assign_booking_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.booking_number is null or new.booking_number = '' then
    new.booking_number := to_char(now() at time zone 'America/Toronto', 'YYYY')
      || '-' || lpad(public.next_document_number('booking')::text, 4, '0');
  end if;
  return new;
end;
$$;

create trigger assign_booking_number
  before insert on public.bookings
  for each row execute function public.assign_booking_number();

create function public.assign_invoice_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Toujours attribué par la base : impossible de fournir un numéro arbitraire.
  new.invoice_number := 'F-' || to_char(now() at time zone 'America/Toronto', 'YYYY')
    || '-' || lpad(public.next_document_number('invoice')::text, 4, '0');
  return new;
end;
$$;

create trigger assign_invoice_number
  before insert on public.invoices
  for each row execute function public.assign_invoice_number();

-- Le numéro de facture est immuable une fois attribué.
create function public.prevent_invoice_number_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.invoice_number is distinct from old.invoice_number then
    raise exception 'Le numéro de facture ne peut pas être modifié';
  end if;
  return new;
end;
$$;

create trigger prevent_invoice_number_change
  before update of invoice_number on public.invoices
  for each row execute function public.prevent_invoice_number_change();

revoke execute on function public.assign_booking_number() from public, anon, authenticated;
revoke execute on function public.assign_invoice_number() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Maximum 5 photos par réservation (MANUEL §5 / §7.2)
-- -----------------------------------------------------------------------------
create function public.enforce_booking_photo_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Verrouille la réservation pour éviter les insertions concurrentes.
  perform 1 from public.bookings where id = new.booking_id for update;

  if (select count(*) from public.booking_photos where booking_id = new.booking_id) >= 5 then
    raise exception 'Maximum de 5 photos par réservation';
  end if;
  return new;
end;
$$;

create trigger enforce_booking_photo_limit
  before insert on public.booking_photos
  for each row execute function public.enforce_booking_photo_limit();

-- -----------------------------------------------------------------------------
-- Vue publique des paramètres (champs non sensibles, MANUEL §5)
-- La vue s'exécute avec les droits de son propriétaire (security_invoker = false)
-- afin d'exposer ces colonnes sans ouvrir la table settings elle-même.
-- -----------------------------------------------------------------------------
create view public.public_settings
with (security_invoker = false)
as
select
  s.business_name,
  s.gst_number,
  s.qst_number,
  s.gst_rate,
  s.qst_rate,
  s.taxes_enabled,
  s.rbq_license_number,
  s.plumbing_enabled,
  -- §2.1 : plomberie offerte seulement si activée ET numéro RBQ fourni
  (s.plumbing_enabled and coalesce(btrim(s.rbq_license_number), '') <> '') as plumbing_available,
  s.travel_fee_cents,
  s.cancellation_hours,
  s.min_notice_hours,
  s.booking_horizon_days,
  s.privacy_officer_name,
  s.privacy_officer_email
from public.settings s
where s.singleton;

revoke all on public.public_settings from public, anon, authenticated;
grant select on public.public_settings to anon, authenticated, service_role;
