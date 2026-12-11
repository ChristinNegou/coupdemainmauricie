-- =============================================================================
-- Storage (MANUEL §5) : buckets privés, accès par URL signée seulement.
--
-- Aucune politique n'est créée sur storage.objects pour ces buckets : seuls le
-- serveur (service role) peut y lire/écrire et générer des URL signées, après
-- avoir vérifié que l'utilisateur a le droit de voir le fichier.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('invoices', 'invoices', false, 10485760, array['application/pdf']),
  (
    'booking-photos',
    'booking-photos',
    false,
    5242880, -- 5 Mo par photo (MANUEL §7.2)
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
  )
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
