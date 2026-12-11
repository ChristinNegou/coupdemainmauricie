-- =============================================================================
-- Données initiales (MANUEL §5) — exécutées par `pnpm db:push` / `pnpm db:reset`.
-- Ré-exécutable sans risque : les lignes existantes ne sont jamais écrasées.
-- Tarifs du MANUEL §0 (valeurs par défaut), en cents. Voir DECISIONS.md.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Services
-- -----------------------------------------------------------------------------
insert into public.services (
  slug, name_fr, name_en, description_fr, description_en,
  base_rate_cents, included_workers, extra_worker_rate_cents,
  min_hours, increment_minutes, late_cancel_fee_cents, max_workers,
  requires_two_addresses, is_active, sort_order
)
values
  (
    'demenagement', 'Déménagement', 'Moving',
    'Un camion et deux déménageurs pour transporter vos biens d''une adresse à l''autre. Facturé à l''heure, par tranches de 15 minutes après le minimum.',
    'One truck and two movers to carry your belongings from one address to another. Billed hourly, in 15-minute increments after the minimum.',
    12000, 2, 4500, 3.00, 15, 10000, 6, true, true, 10
  ),
  (
    'manutention', 'Manutention', 'Labour / handling',
    'Un travailleur pour charger, décharger ou déplacer des objets lourds sur place. Ajoutez des travailleurs au besoin.',
    'One worker to load, unload or move heavy items on site. Add workers as needed.',
    5500, 1, 5000, 2.00, 15, 5000, 4, false, true, 20
  ),
  (
    'nettoyage', 'Nettoyage', 'Cleaning',
    'Un travailleur pour le nettoyage résidentiel, avant ou après un déménagement. Ajoutez des travailleurs au besoin.',
    'One worker for residential cleaning, before or after a move. Add workers as needed.',
    4500, 1, 4000, 2.00, 15, 5000, 4, false, true, 30
  ),
  (
    -- Offert seulement si settings.plumbing_enabled = true ET numéro RBQ fourni (MANUEL §2.1)
    'plomberie', 'Plomberie', 'Plumbing',
    'Un plombier pour les réparations et petits travaux de plomberie résidentielle.',
    'One plumber for residential plumbing repairs and small jobs.',
    9500, 1, 0, 1.00, 15, 7500, 1, false, true, 40
  )
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Heures d'ouverture : lundi-samedi 7 h-19 h, dimanche fermé (aucune ligne)
-- weekday : 0 = dimanche … 6 = samedi
-- -----------------------------------------------------------------------------
insert into public.availability_rules (weekday, open_time, close_time, max_bookings_per_day)
select d, time '07:00', time '19:00', 4
from generate_series(1, 6) as d
on conflict (weekday) do nothing;

-- -----------------------------------------------------------------------------
-- Paramètres (ligne unique)
-- TPS/TVQ non fournis → taxes désactivées ; RBQ non fourni → plomberie désactivée.
-- -----------------------------------------------------------------------------
insert into public.settings (
  business_name, gst_number, qst_number, gst_rate, qst_rate, taxes_enabled,
  rbq_license_number, plumbing_enabled, travel_fee_cents, cancellation_hours,
  min_notice_hours, booking_horizon_days, privacy_officer_name, privacy_officer_email
)
values (
  'Coup de Main Mauricie', null, null, 0.05, 0.09975, false,
  null, false, 0, 48,
  24, 60, null, 'info@coupdemainmauricie.ca'
)
on conflict (singleton) do nothing;
