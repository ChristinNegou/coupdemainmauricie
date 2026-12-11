-- =============================================================================
-- Phase 9 — compte client : suppression du compte (Loi 25)
-- =============================================================================
-- Anonymise les renseignements personnels d'un client. Les réservations passées et
-- les factures sont conservées (obligations fiscales) mais dissociées du compte.
-- Refusé s'il reste une réservation en cours (à annuler d'abord).
-- Le compte Auth est ensuite supprimé par le serveur (API admin).

create function public.anonymize_client(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if exists (
    select 1 from public.bookings
    where client_id = p_user_id
      and status in ('pending_payment', 'requested', 'confirmed', 'in_progress')
  ) then
    raise exception 'active_bookings';
  end if;

  -- Adresses courriel inscrites dans l'historique des envois
  update public.audit_log a
     set payload = a.payload - 'to'
   where a.entity = 'bookings'
     and a.entity_id in (select b.id from public.bookings b where b.client_id = p_user_id);

  update public.bookings
     set client_id = null,
         contact_name = 'Client supprimé',
         contact_email = 'supprime@invalid.invalid',
         contact_phone = '0000000',
         address_from = '[supprimé]',
         address_to = null,
         postal_code = '[supprimé]',
         access_notes = null,
         description = null,
         admin_notes = null
   where client_id = p_user_id;
  get diagnostics v_count = row_count;

  update public.profiles
     set full_name = null,
         phone = null,
         email = null,
         stripe_customer_id = null,
         default_payment_method_id = null,
         deleted_at = now()
   where id = p_user_id;

  return v_count;
end;
$$;

revoke all on function public.anonymize_client(uuid) from public, anon, authenticated;
grant execute on function public.anonymize_client(uuid) to service_role;
