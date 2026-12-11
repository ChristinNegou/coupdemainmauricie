-- =============================================================================
-- Limitation de débit (MANUEL §2.4) pour les routes de contact et de réservation.
-- Stockée en base car les fonctions Vercel ne partagent pas de mémoire.
-- La clé est un hachage (jamais l'adresse IP en clair — Loi 25).
-- =============================================================================

create table public.rate_limits (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rate_limits_key_window_key unique (key, window_start)
);

create trigger set_updated_at before update on public.rate_limits
  for each row execute function public.set_updated_at();

-- RLS sans politique + aucun privilège : service role seulement.
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

-- Incrémente le compteur de la fenêtre courante et indique si la limite est respectée.
create function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );
  v_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Paramètres de limitation invalides';
  end if;

  insert into public.rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start)
    do update set count = public.rate_limits.count + 1
  returning count into v_count;

  -- Nettoyage opportuniste des fenêtres expirées.
  delete from public.rate_limits where window_start < now() - interval '1 day';

  return v_count <= p_limit;
end;
$$;

revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
