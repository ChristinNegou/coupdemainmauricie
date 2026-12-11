-- =============================================================================
-- Phase 8 — courriels et factures
-- =============================================================================

-- Rappel 24 h : envoyé une seule fois (remis à NULL si la réservation est reprogrammée).
alter table public.bookings add column reminder_sent_at timestamptz;

create index bookings_reminder_idx on public.bookings (scheduled_date)
  where status = 'confirmed' and reminder_sent_at is null;
