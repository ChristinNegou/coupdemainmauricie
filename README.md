# Coup de Main Mauricie

Site de réservation de services à l'heure (déménagement, manutention, nettoyage, plomberie) à Trois-Rivières.
Spécification complète : [`MANUEL.md`](./MANUEL.md). Décisions et valeurs par défaut : [`DECISIONS.md`](./DECISIONS.md).

**Stack** : Next.js (App Router) + TypeScript · Tailwind CSS + shadcn/ui · Supabase · Stripe · Resend · Vercel.

## Prérequis

- Node.js 22 ou plus récent
- pnpm (`npm install -g pnpm`)
- Un projet Supabase **de développement** en ligne (pas de Docker requis ; la CLI Supabase est installée avec le projet)
- Plus tard : [CLI Stripe](https://docs.stripe.com/stripe-cli) (phase 6)

## Lancer en local

```bash
pnpm install
cp .env.example .env.local   # puis remplir les valeurs
pnpm dev
```

Ouvrir http://localhost:3000.

> Le serveur **refuse de démarrer** si une variable d'environnement manque ou est invalide (`lib/env.ts`).
> Un `.env.local` avec des valeurs factices est fourni pour la phase 1 ; remplacez-les par vos vraies clés **de test**.

## Scripts

| Commande                            | Rôle                                                                  |
| ----------------------------------- | --------------------------------------------------------------------- |
| `pnpm dev`                          | Serveur de développement                                              |
| `pnpm build` / `pnpm start`         | Build et serveur de production                                        |
| `pnpm lint`                         | ESLint                                                                |
| `pnpm typecheck`                    | Vérification TypeScript                                               |
| `pnpm format` / `pnpm format:check` | Prettier                                                              |
| `pnpm test` / `pnpm test:watch`     | Tests unitaires (Vitest)                                              |
| `pnpm test:coverage`                | Tests + couverture (100 % exigé sur `lib/pricing.ts`)                 |
| `pnpm make-admin <courriel>`        | Donne le rôle admin à un compte existant (`--retirer` pour l'enlever) |
| `pnpm db:push`                      | Applique les nouvelles migrations (+ seed) au projet lié              |
| `pnpm db:reset`                     | ⚠️ Efface et recrée la base du projet lié (dev seulement)             |
| `pnpm db:types`                     | Régénère `lib/supabase/database.types.ts` depuis le projet lié        |

## Base de données (projet Supabase de développement, en ligne)

Pas de Docker : on travaille sur un projet Supabase **dédié au développement**, distinct du projet de production (phase 10).

Première fois :

```bash
npx supabase login                          # ouvre le navigateur
npx supabase link --project-ref <ref-dev>   # demande le mot de passe de la base
pnpm db:push                                # applique les migrations + seed.sql
pnpm db:types                               # génère lib/supabase/database.types.ts
```

Ensuite, copier dans `.env.local` (Dashboard → Project Settings → API) : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

> ⚠️ `pnpm db:reset` **efface toute la base du projet lié** puis la recrée. À n'utiliser que sur le projet de développement.

Fichiers de migration :

| Fichier                                                    | Contenu                                                                                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `…_schema.sql`                                             | Types énumérés, tables, index, triggers `updated_at`                                                                                  |
| `…_functions.sql`                                          | `is_admin()`, création du profil à l'inscription, numérotation `AAAA-NNNN` / `F-AAAA-NNNN`, limite de 5 photos, vue `public_settings` |
| `…_rls.sql`                                                | RLS sur toutes les tables, privilèges, politiques                                                                                     |
| `…_storage.sql`                                            | Buckets privés `invoices` et `booking-photos`                                                                                         |
| `…_rate_limits.sql`                                        | Table `rate_limits` et `check_rate_limit()` (limitation de débit)                                                                     |
| `…_booking_functions.sql`, `…_booking_optional_fields.sql` | Capacité par jour, `get_booked_counts()`, `create_pending_booking()` (verrou par date)                                                |
| `…_full_payment_guest.sql`                                 | Paiement complet (`full`), frais d'annulation tardive, coordonnées sur la réservation (sans compte)                                   |
| `…_admin_functions.sql`                                    | `reschedule_booking()` (reprogrammation avec contrôle de capacité), index de recherche                                                |
| `…_notifications.sql`                                      | Colonne `reminder_sent_at` (rappel de la veille envoyé une seule fois)                                                                |
| `…_client_account.sql`                                     | `anonymize_client()` : suppression du compte (Loi 25), factures conservées                                                            |

## Paiements Stripe (mode test)

1. Dans le tableau de bord Stripe (**mode test**), copier `sk_test_…` et `pk_test_…` dans `.env.local` (`STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`). Les clés `live` sont refusées hors production.
2. Relayer les webhooks vers le serveur local (garder ce terminal ouvert) :

   ```bash
   stripe login
   stripe listen --forward-to localhost:3000/api/stripe/webhook --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,charge.refunded,refund.updated,refund.failed
   ```

   Copier le secret `whsec_…` affiché dans `STRIPE_WEBHOOK_SECRET`, puis redémarrer `pnpm dev`.

3. Réserver sur `/reserver` (sans compte ou connecté) et payer le prix complet avec la carte de test `4242 4242 4242 4242` (date future, CVC quelconque).

Tâche d'expiration (secours) : `curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/expire-bookings`.

## Administration

Créer son compte sur `/inscription`, puis `pnpm make-admin <courriel>`. L'espace `/admin` contient : tableau de bord, réservations (confirmer, refuser, reprogrammer, démarrer, terminer, annuler, rembourser, notes), calendrier, clients, services et tarifs, disponibilités, paramètres et exports CSV.

Événements Stripe utilisés par le webhook : `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`, `refund.updated`, `refund.failed`.

## Factures et courriels

- **Facture PDF** : émise automatiquement au paiement (numéro `F-AAAA-NNNN` attribué par la base, sans trou), stockée dans le bucket privé `invoices` et jointe au courriel « Paiement reçu ». L'admin la télécharge depuis la fiche de réservation (`/factures/<id>`, lien signé de 5 min) ; s'il n'y en a pas, le bouton « Générer la facture » la crée.
- **Courriels** (Resend + React Email, gabarit `emails/booking-email.tsx`) : paiement reçu (client + admin), confirmation (avec fichier `.ics`), nouvelle date (`.ics` mis à jour), refus, annulation (client + admin), remboursement, rappel de la veille. Chaque envoi est inscrit dans l'historique de la réservation.
- **En local sans clé Resend** (`RESEND_API_KEY=re_remplacer…`), les courriels sont affichés dans le terminal de `pnpm dev` au lieu d'être envoyés.
- **Rappel de la veille** : `curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/send-reminders` (une fois par jour ; sans risque de doublon).

## Compte client et suivi

- `/compte` : réservations à venir et passées, fiche avec facture et annulation (remboursement affiché avant de confirmer), profil, suppression du compte.
- `/suivi/<id>?t=<jeton>` : lien « Gérer ma réservation » des courriels, pour les clients avec ou sans compte. Exige `BOOKING_LINK_SECRET` (32 caractères ou plus) dans `.env.local` et dans Vercel.

## Tests de bout en bout (Playwright)

```bash
pnpm test:e2e
```

Compile l'application dans `.next-e2e`, la sert sur le port 3200 et joue le parcours complet contre le projet Supabase de dev et Stripe en **mode test** (vrai paiement par carte 4242, puis remboursement). Prérequis : Google Chrome installé, `.env.local` rempli avec une clé `sk_test_`. Tout ce que le test crée est supprimé à la fin.

## Mise en ligne

Suivre [`docs/MISE-EN-LIGNE.md`](./docs/MISE-EN-LIGNE.md) (étapes numérotées : Supabase de production, authentification et gabarits de courriel `supabase/templates/`, Resend, Stripe live, Vercel, domaine, tâches planifiées `supabase/production/cron.sql`, compte admin, réservation de test à 1 $).

## Structure

```
app/
  (public)/   pages publiques (accueil, services, réserver, tarifs, contact, légales)
  (auth)/     connexion, inscription, mot de passe oublié
  compte/     espace client
  admin/      administration
  api/        webhook Stripe, tâches planifiées
components/   ui/ (shadcn), booking/, admin/, layout/
lib/          logique serveur (env, prix, Stripe, Supabase, courriels, validation)
emails/       gabarits React Email
supabase/     migrations SQL, seed
tests/        unit/ (Vitest), e2e/ (Playwright)
```
