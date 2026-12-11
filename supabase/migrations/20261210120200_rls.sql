-- =============================================================================
-- Row Level Security (MANUEL §2.4 et §5)
--
-- Principe :
--   * RLS activée sur TOUTES les tables de public.
--   * Privilèges SQL resserrés (défense en profondeur) : anon/authenticated ne
--     reçoivent que les droits strictement nécessaires ; la RLS filtre les lignes.
--   * Les écritures liées à l'argent et au cycle de vie (bookings, booking_photos,
--     invoices, payments, stripe_events, audit_log, document_counters) passent
--     UNIQUEMENT par le serveur avec la clé service role, après vérification
--     d'autorisation côté serveur (transitionBooking, facturation, webhook).
--
-- NB : toute nouvelle table ajoutée plus tard doit recevoir ses GRANT explicites.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Activer la RLS partout
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_photos enable row level security;
alter table public.time_entries enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.availability_rules enable row level security;
alter table public.blackout_dates enable row level security;
alter table public.settings enable row level security;
alter table public.stripe_events enable row level security;
alter table public.audit_log enable row level security;
alter table public.document_counters enable row level security;

-- -----------------------------------------------------------------------------
-- Privilèges SQL
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

-- « all tables » inclut les vues : on rétablit la lecture de public_settings.
grant select on public.public_settings to anon, authenticated;

-- Lecture publique du catalogue et des disponibilités
grant select on public.services, public.availability_rules, public.blackout_dates
  to anon, authenticated;

-- Lecture (filtrée par RLS) pour les utilisateurs connectés
grant select on
  public.profiles, public.bookings, public.booking_photos, public.time_entries,
  public.invoices, public.payments, public.settings, public.stripe_events,
  public.audit_log
  to authenticated;

-- Profil : seules ces colonnes sont modifiables par l'utilisateur.
-- (role, stripe_customer_id, default_payment_method_id, email, deleted_at : serveur seulement)
grant update (full_name, phone, preferred_language) on public.profiles to authenticated;

-- Écritures admin (contrôlées par les politiques is_admin())
grant insert, update, delete on
  public.services, public.availability_rules, public.blackout_dates, public.time_entries
  to authenticated;
grant update on public.settings to authenticated;

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create policy "profiles: lecture de son profil ou admin"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: modification de son profil"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()) and deleted_at is null)
  with check (id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- services : lecture publique des services actifs, écriture admin
-- -----------------------------------------------------------------------------
create policy "services: lecture publique des services actifs"
  on public.services for select
  to anon, authenticated
  using (is_active or (select public.is_admin()));

create policy "services: insertion admin"
  on public.services for insert
  to authenticated
  with check ((select public.is_admin()));

create policy "services: modification admin"
  on public.services for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "services: suppression admin"
  on public.services for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- availability_rules / blackout_dates : lecture publique, écriture admin
-- -----------------------------------------------------------------------------
create policy "availability_rules: lecture publique"
  on public.availability_rules for select
  to anon, authenticated
  using (true);

create policy "availability_rules: insertion admin"
  on public.availability_rules for insert
  to authenticated
  with check ((select public.is_admin()));

create policy "availability_rules: modification admin"
  on public.availability_rules for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "availability_rules: suppression admin"
  on public.availability_rules for delete
  to authenticated
  using ((select public.is_admin()));

create policy "blackout_dates: lecture publique"
  on public.blackout_dates for select
  to anon, authenticated
  using (true);

create policy "blackout_dates: insertion admin"
  on public.blackout_dates for insert
  to authenticated
  with check ((select public.is_admin()));

create policy "blackout_dates: modification admin"
  on public.blackout_dates for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "blackout_dates: suppression admin"
  on public.blackout_dates for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- bookings / booking_photos / invoices / payments :
-- client = lecture de ses lignes ; admin = lecture de tout ;
-- écriture = serveur (service role) seulement.
-- -----------------------------------------------------------------------------
create policy "bookings: lecture de ses réservations ou admin"
  on public.bookings for select
  to authenticated
  using (client_id = (select auth.uid()) or (select public.is_admin()));

create policy "booking_photos: lecture de ses photos ou admin"
  on public.booking_photos for select
  to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.bookings b
      where b.id = booking_photos.booking_id
        and b.client_id = (select auth.uid())
    )
  );

create policy "invoices: lecture de ses factures ou admin"
  on public.invoices for select
  to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.bookings b
      where b.id = invoices.booking_id
        and b.client_id = (select auth.uid())
    )
  );

create policy "payments: lecture de ses paiements ou admin"
  on public.payments for select
  to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.bookings b
      where b.id = payments.booking_id
        and b.client_id = (select auth.uid())
    )
  );

-- -----------------------------------------------------------------------------
-- time_entries : admin seulement
-- -----------------------------------------------------------------------------
create policy "time_entries: lecture admin"
  on public.time_entries for select
  to authenticated
  using ((select public.is_admin()));

create policy "time_entries: insertion admin"
  on public.time_entries for insert
  to authenticated
  with check ((select public.is_admin()));

create policy "time_entries: modification admin"
  on public.time_entries for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "time_entries: suppression admin"
  on public.time_entries for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- settings : admin (lecture publique via la vue public_settings)
-- -----------------------------------------------------------------------------
create policy "settings: lecture admin"
  on public.settings for select
  to authenticated
  using ((select public.is_admin()));

create policy "settings: modification admin"
  on public.settings for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- stripe_events / audit_log : lecture admin, écriture service role
-- document_counters : aucune politique → service role seulement
-- -----------------------------------------------------------------------------
create policy "stripe_events: lecture admin"
  on public.stripe_events for select
  to authenticated
  using ((select public.is_admin()));

create policy "audit_log: lecture admin"
  on public.audit_log for select
  to authenticated
  using ((select public.is_admin()));
