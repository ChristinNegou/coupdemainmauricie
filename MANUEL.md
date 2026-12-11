# MANUEL DE CONCEPTION — Site de réservation de services à l'heure

> **Pour Claude Code** : ce document est la spécification complète du projet. Lis-le en entier avant d'écrire du code. Travaille **phase par phase** (section 12). À la fin de chaque phase, arrête-toi, résume ce qui a été fait, liste ce que je dois tester et attends mon « OK » avant de passer à la suivante. Si une information manque, utilise la valeur par défaut indiquée ici et note-la dans `DECISIONS.md` plutôt que de bloquer.

---

## 0. Informations à remplir par le propriétaire (avant de lancer Claude Code)

Remplace chaque `[À REMPLIR]`. Si un champ reste vide, Claude Code utilise la valeur par défaut entre parenthèses.

| Champ | Valeur |
|---|---|
| Nom de l'entreprise | [À REMPLIR] |
| Nom de domaine | [À REMPLIR] (ex. monentreprise.ca) |
| Courriel de contact / d'envoi | [À REMPLIR] |
| Téléphone | [4388993164] |
| Ville / zone desservie | [À REMPLIR] (défaut : Trois-Rivières et environs, rayon 50 km) |
| Numéro TPS | [À REMPLIR] (vide = petit fournisseur, taxes désactivées) |
| Numéro TVQ | [À REMPLIR] |
| Numéro de licence RBQ (plomberie, sous-catégorie 15.5) | [À REMPLIR] (vide = service plomberie désactivé, voir §2.1) |
| Couleur principale de la marque | [À REMPLIR] (défaut : #1E40AF) |
| Logo | [À REMPLIR] (défaut : nom en texte) |

### Tarifs par défaut (modifiables ensuite dans l'admin)

| Service | Taux horaire de base | Par travailleur additionnel | Minimum facturé | Dépôt à la réservation |
|---|---|---|---|---|
| Déménagement (1 camion + 2 déménageurs) | [À REMPLIR] (défaut 120 $/h) | [À REMPLIR] (défaut 45 $/h) | 3 h | 100 $ |
| Manutention (1 travailleur) | [À REMPLIR] (défaut 55 $/h) | [À REMPLIR] (défaut 50 $/h) | 2 h | 50 $ |
| Nettoyage (1 travailleur) | [À REMPLIR] (défaut 45 $/h) | [À REMPLIR] (défaut 40 $/h) | 2 h | 50 $ |
| Plomberie (1 plombier) | [À REMPLIR] (défaut 95 $/h) | — | 1 h | 75 $ |

- Facturation par tranches de **15 minutes** après le minimum.
- Frais de déplacement fixes par réservation : [À REMPLIR] (défaut 0 $, champ configurable).
- Politique d'annulation : remboursement complet du dépôt si annulé **plus de 48 h** avant ; dépôt conservé sinon (configurable).

---

## 1. Objectif du projet

Un site web complet, en français (anglais en option), où un client peut :

1. Voir les services (déménagement, plomberie, manutention, nettoyage) et leurs taux horaires.
2. Estimer le coût selon le nombre d'heures et de travailleurs.
3. Réserver une date et une plage horaire, payer un **dépôt** en ligne par Stripe ; sa carte est **enregistrée** pour le solde.
4. Suivre ses réservations et télécharger ses factures dans son compte.

Et où le propriétaire (admin) peut :

1. Accepter / refuser / reprogrammer les demandes.
2. Saisir les **heures réellement travaillées** à la fin du travail.
3. Déclencher la facturation finale : le système calcule le total (taxes incluses), soustrait le dépôt et **débite automatiquement la carte enregistrée** du solde (ou rembourse la différence).
4. Gérer les services, les tarifs, les disponibilités, les clients et les paramètres.

---

## 2. Contraintes importantes (à respecter dans le code)

### 2.1 Plomberie = service réglementé au Québec
Exécuter des travaux de plomberie au Québec exige une licence d'entrepreneur de la RBQ (sous-catégorie 15.5). Le code doit donc :
- Avoir un paramètre `plumbing_enabled` (booléen) dans la table `settings`, **faux par défaut**.
- N'afficher et ne permettre la réservation du service plomberie que si `plumbing_enabled = true` **et** `rbq_license_number` est rempli.
- Afficher le numéro de licence RBQ dans le pied de page et sur la page du service plomberie quand il est actif.

### 2.2 Hébergement
**Supabase n'héberge pas de site web front-end** (il fournit la base de données, l'authentification, le stockage de fichiers et les Edge Functions). Architecture retenue :
- **Supabase** : base de données PostgreSQL, Auth, Storage (factures PDF, photos), Row Level Security.
- **Vercel** (plan gratuit Hobby pour démarrer) : héberge l'application Next.js, y compris les routes API serveur et le webhook Stripe.
- **Stripe** : paiements (compte existant).
- **Resend** : courriels transactionnels (plan gratuit suffisant au départ).

### 2.3 Lois québécoises à respecter dans l'interface
- **Charte de la langue française** : le site est en français par défaut ; l'anglais, s'il est ajouté, ne doit pas prédominer.
- **Loi 25 (protection des renseignements personnels)** : page « Politique de confidentialité » avec le nom du responsable de la protection des renseignements personnels, bandeau de consentement aux témoins (cookies) — aucun témoin analytique avant consentement —, et une fonction « Supprimer mon compte et mes données » dans le compte client.
- **Taxes** : TPS 5 % et TVQ 9,975 %, calculées séparément, affichées séparément, avec les numéros d'inscription sur chaque facture. Si les numéros ne sont pas fournis, taxes à 0 et mention « Fournisseur non inscrit aux taxes » sur la facture.
- Page « Conditions de service » (annulation, dépôt, minimum facturé, tranches de 15 min, dommages, responsabilité). Générer un brouillon clairement marqué **« À faire valider par un juriste »**.

### 2.4 Règles de sécurité non négociables
- **Aucun prix ne vient du navigateur.** Toute somme facturée est recalculée côté serveur à partir de la base de données.
- Montants stockés en **cents (entiers)**, devise **CAD**. Jamais de `float` pour l'argent.
- Le webhook Stripe vérifie la signature (`STRIPE_WEBHOOK_SECRET`) et est **idempotent** (table `stripe_events`).
- La clé `SUPABASE_SERVICE_ROLE_KEY` et `STRIPE_SECRET_KEY` ne sont utilisées **que côté serveur**, jamais importées dans un composant client.
- RLS activée sur **toutes** les tables. Un client ne voit que ses propres données. Seul un admin (`profiles.role = 'admin'`) voit tout.
- Validation de tous les formulaires avec **Zod**, côté client et côté serveur.
- Limitation de débit (rate limiting) sur les routes de réservation et de contact.

---

## 3. Stack technique

| Couche | Choix |
|---|---|
| Framework | Next.js (dernière version stable, App Router) + TypeScript strict |
| Style | Tailwind CSS + shadcn/ui |
| Formulaires | React Hook Form + Zod |
| Base de données / Auth | Supabase (`@supabase/ssr` pour l'auth côté serveur) |
| Paiements | Stripe (`stripe` Node SDK, Stripe Checkout + PaymentIntents) |
| Courriels | Resend + React Email |
| PDF des factures | `@react-pdf/renderer` |
| Dates | `date-fns` + `date-fns-tz`, fuseau **America/Toronto** |
| Tests | Vitest (logique), Playwright (parcours principal) |
| Hébergement | Vercel |
| Gestion de paquets | pnpm |

---

## 4. Modèle de facturation à l'heure (cœur du système)

Comme le nombre d'heures réel n'est connu qu'après le travail, le paiement se fait en **deux temps** :

### Étape A — Réservation (client)
1. Le client choisit : service, nombre de travailleurs, date, heure de début, heures estimées, adresse(s), détails.
2. Le serveur calcule l'**estimation** (affichée seulement, non facturée).
3. Le serveur crée une **Stripe Checkout Session** en mode `payment` pour le **dépôt** seulement, avec :
   - `customer` = client Stripe lié au profil (le créer s'il n'existe pas) ;
   - `payment_intent_data.setup_future_usage = 'off_session'` (enregistre la carte pour le solde) ;
   - `metadata.booking_id`.
4. Le webhook `checkout.session.completed` passe la réservation de `pending_payment` à `requested`, enregistre le paiement et le `payment_method` par défaut du client.

### Étape B — Confirmation (admin)
- L'admin confirme (`confirmed`) ou refuse (`rejected` → remboursement automatique du dépôt).

### Étape C — Fin du travail (admin)
1. L'admin saisit les heures réelles (heure de début / fin, pauses non facturées) et le nombre de travailleurs réellement présents.
2. Le serveur calcule le total final avec la fonction pure `computeFinalInvoice()` (§4.1).
3. L'admin voit un aperçu puis clique « Facturer ».
4. Si solde > 0 : création d'un `PaymentIntent` avec `customer`, `payment_method` enregistré, `off_session: true`, `confirm: true`.
   - Succès → statut `paid`, facture PDF générée, courriel envoyé.
   - Échec `authentication_required` ou carte refusée → statut `payment_due`, création d'un lien Stripe Checkout pour le solde, envoyé par courriel au client. L'admin voit l'alerte.
5. Si solde < 0 (dépôt supérieur au total) : remboursement partiel du dépôt via `refunds.create`.
6. Si solde = 0 : statut `paid` directement.

### 4.1 Règles de calcul (`lib/pricing.ts`, fonctions pures, 100 % testées)

```
heures_facturables = max(minimum_service, arrondi_supérieur_au_quart_d_heure(durée_réelle - pauses))
taux_horaire = taux_base + (travailleurs - travailleurs_inclus) * taux_travailleur_additionnel
sous_total = heures_facturables * taux_horaire + frais_deplacement + extras
TPS = arrondi(sous_total * 0.05)
TVQ = arrondi(sous_total * 0.09975)
total = sous_total + TPS + TVQ
solde = total - dépôt_payé
```
- Tous les calculs en cents. Arrondi « demi vers le haut » au cent.
- Les taux de taxe proviennent de `settings`, pas du code en dur.
- **Tests obligatoires** : minimum appliqué ; arrondi 2 h 01 → 2 h 15 ; travailleur additionnel ; taxes désactivées ; solde négatif ; frais de déplacement.

---

## 5. Schéma de base de données (Supabase / PostgreSQL)

Créer via des **migrations SQL** dans `supabase/migrations/` (utiliser la CLI Supabase). Toutes les tables ont `id uuid primary key default gen_random_uuid()`, `created_at timestamptz default now()`, `updated_at` géré par trigger.

```
profiles
  id (= auth.users.id), role ('client' | 'admin') default 'client',
  full_name, phone, stripe_customer_id, default_payment_method_id,
  preferred_language ('fr'|'en') default 'fr', deleted_at

services
  slug ('demenagement'|'plomberie'|'manutention'|'nettoyage'), name_fr, name_en,
  description_fr, description_en, image_url,
  base_rate_cents, included_workers int, extra_worker_rate_cents,
  min_hours numeric(4,2), increment_minutes int default 15,
  deposit_cents, max_workers int, requires_two_addresses bool (vrai pour déménagement),
  is_active bool, sort_order int

bookings
  booking_number text unique (format AAAA-NNNN), client_id → profiles,
  service_id → services, status (enum, voir §6),
  scheduled_date date, start_time time, estimated_hours numeric(4,2), workers int,
  address_from, address_to (nullable), city, postal_code,
  access_notes (étage, ascenseur, stationnement), description,
  estimate_cents, deposit_cents,
  rate_snapshot jsonb   ← copie des tarifs au moment de la réservation (les changements de prix futurs n'affectent pas les réservations existantes)
  admin_notes, cancelled_at, cancel_reason

booking_photos
  booking_id, storage_path    (le client peut joindre jusqu'à 5 photos, ex. fuite, volume à déménager)

time_entries
  booking_id, started_at timestamptz, ended_at timestamptz,
  break_minutes int, workers int, entered_by → profiles

invoices
  booking_id, invoice_number unique (format F-AAAA-NNNN, séquentiel sans trou),
  billable_minutes, hourly_rate_cents, subtotal_cents, travel_fee_cents, extras jsonb,
  gst_cents, qst_cents, total_cents, deposit_applied_cents, balance_cents,
  pdf_path, issued_at

payments
  booking_id, invoice_id (nullable), kind ('deposit'|'balance'|'refund'),
  amount_cents, stripe_payment_intent_id, stripe_checkout_session_id,
  stripe_refund_id, status ('pending'|'succeeded'|'failed'|'refunded')

availability_rules
  weekday 0-6, open_time, close_time, max_bookings_per_day int

blackout_dates
  date, reason

settings (une seule ligne)
  business_name, gst_number, qst_number, gst_rate numeric default 0.05,
  qst_rate numeric default 0.09975, taxes_enabled bool,
  rbq_license_number, plumbing_enabled bool default false,
  travel_fee_cents, cancellation_hours int default 48,
  min_notice_hours int default 24, booking_horizon_days int default 60,
  privacy_officer_name, privacy_officer_email

stripe_events
  stripe_event_id unique, type, processed_at   (idempotence du webhook)

audit_log
  actor_id, action, entity, entity_id, payload jsonb
```

### Politiques RLS
- `profiles` : un utilisateur lit/modifie sa propre ligne (sauf `role`, `stripe_customer_id`) ; admin lit tout.
- `services`, `availability_rules`, `blackout_dates` : lecture publique des lignes actives ; écriture admin seulement.
- `bookings`, `booking_photos`, `invoices`, `payments` : client = seulement ses lignes (lecture) ; création de réservation uniquement via route serveur ; admin = tout.
- `time_entries`, `settings` (écriture), `stripe_events`, `audit_log` : admin / service role seulement. `settings` lisible publiquement pour les champs non sensibles via une **vue** `public_settings`.
- Créer une fonction SQL `is_admin()` (`security definer`) utilisée dans les politiques.
- Trigger : à la création d'un utilisateur dans `auth.users`, créer la ligne `profiles`.
- Storage : bucket privé `invoices` et bucket privé `booking-photos`, accès par URL signée seulement.

### Données initiales (`supabase/seed.sql`)
Les 4 services avec les tarifs du §0, les heures d'ouverture (lundi-samedi 7 h-19 h, dimanche fermé), la ligne `settings`.

---

## 6. Cycle de vie d'une réservation

```
pending_payment ──(dépôt payé)──▶ requested ──(admin)──▶ confirmed ──▶ in_progress ──▶ completed
      │                               │                     │                             │
      │ (30 min sans paiement)        └─(admin)─▶ rejected   │                             ▼
      ▼                                (dépôt remboursé)     │                   ┌── paid
   expired                                                  │                   └── payment_due ──▶ paid
                       cancelled ◀──(client ou admin)───────┘
```
- `pending_payment` non payé depuis 30 min → `expired` (tâche planifiée : Vercel Cron toutes les 15 min, ou `pg_cron` dans Supabase).
- Annulation par le client possible jusqu'à `requested`/`confirmed` ; remboursement selon `cancellation_hours`.
- Chaque changement de statut → entrée `audit_log` + courriel au client.
- Implémenter les transitions dans **une seule** fonction serveur `transitionBooking(bookingId, toStatus, actor)` qui refuse toute transition non listée.

---

## 7. Pages et fonctionnalités

### 7.1 Public
| Route | Contenu |
|---|---|
| `/` | Héros (titre, sous-titre, bouton « Réserver »), 4 cartes services avec taux horaire « à partir de », section « Comment ça marche » (3 étapes), zone desservie, FAQ, témoignages (section vide masquée tant qu'il n'y en a pas — **ne jamais inventer de témoignages**), appel à l'action. |
| `/services/[slug]` | Description, ce qui est inclus, taux, minimum, **calculateur interactif** (heures × travailleurs → estimation avec taxes), bouton réserver. |
| `/reserver` | Formulaire en étapes (voir 7.2). |
| `/tarifs` | Tableau de tous les tarifs, règles de facturation (minimum, tranches de 15 min, dépôt, déplacement). |
| `/a-propos`, `/contact` | Formulaire de contact (Zod + rate limit + honeypot anti-spam) qui envoie un courriel à l'admin. |
| `/conditions`, `/confidentialite` | Pages légales (§2.3). |
| `/connexion`, `/inscription`, `/mot-de-passe-oublie` | Auth Supabase : courriel + mot de passe et lien magique. |

### 7.2 Formulaire de réservation (`/reserver`)
1. **Service** (présélectionné si venu d'une page service).
2. **Détails** : nombre de travailleurs (1 à `max_workers`), heures estimées (min = `min_hours`), description, photos (optionnel, max 5, 5 Mo chacune, images seulement).
3. **Lieu** : adresse (et adresse d'arrivée pour déménagement), étage, ascenseur, stationnement.
4. **Date et heure** : calendrier qui grise les dimanches, les `blackout_dates`, les jours complets (`max_bookings_per_day`), les dates avant `min_notice_hours` et après `booking_horizon_days`. Plages de 30 min dans les heures d'ouverture.
5. **Coordonnées** : si non connecté, création de compte intégrée (nom, courriel, téléphone, mot de passe) — ou connexion.
6. **Récapitulatif** : estimation détaillée (sous-total, TPS, TVQ, total estimé), montant du dépôt, rappel clair : « *Le montant final sera calculé selon les heures réellement travaillées. Votre carte sera enregistrée et débitée du solde à la fin du travail.* » + case à cocher obligatoire d'acceptation des conditions.
7. **Paiement** → redirection Stripe Checkout → retour sur `/reservation/confirmee?session_id=...` (vérifier la session côté serveur avant d'afficher le succès).

Sauvegarder la progression du formulaire dans `sessionStorage` pour ne rien perdre au rechargement.

### 7.3 Compte client (`/compte`)
- Liste des réservations (à venir / passées) avec statut en badge coloré.
- Détail d'une réservation : infos, heures facturées, paiements, téléchargement de facture PDF (URL signée).
- Annuler une réservation (avec affichage du remboursement applicable avant confirmation).
- Payer un solde dû (`payment_due`) → lien Checkout.
- Gérer la carte enregistrée → **Stripe Customer Portal**.
- Modifier profil ; **supprimer mon compte** (anonymise les données personnelles, conserve les factures pour obligations fiscales).

### 7.4 Administration (`/admin`, accès `role = 'admin'` seulement, vérifié dans le middleware **et** côté serveur)
- **Tableau de bord** : réservations du jour et de la semaine, demandes en attente, soldes impayés, revenus du mois (somme des paiements `succeeded` moins remboursements).
- **Calendrier** : vue semaine/mois des réservations confirmées, colorées par service.
- **Réservations** : liste filtrable (statut, service, date, recherche par nom/numéro). Détail avec actions : confirmer, refuser, reprogrammer, démarrer, **saisir les heures**, aperçu facture, **facturer**, rembourser (total ou partiel avec motif), notes internes.
- **Clients** : liste, historique, total dépensé.
- **Services & tarifs** : modifier taux, minimums, dépôts, activer/désactiver.
- **Disponibilités** : heures d'ouverture, capacité par jour, dates bloquées.
- **Paramètres** : entreprise, taxes, RBQ, plomberie activée, frais de déplacement, politique d'annulation.
- **Exports** : CSV des factures et paiements par période (pour la comptabilité).
- Créer le premier admin : script `pnpm make-admin <courriel>` qui met `role = 'admin'`.

---

## 8. Courriels transactionnels (Resend + React Email, en français)

| Déclencheur | Destinataire |
|---|---|
| Dépôt payé / demande reçue | Client + admin |
| Réservation confirmée (avec fichier .ics à ajouter au calendrier) | Client |
| Réservation refusée + remboursement | Client |
| Rappel 24 h avant (tâche planifiée) | Client |
| Facture finale payée (PDF joint) | Client |
| Échec de paiement du solde (lien de paiement) | Client + admin |
| Annulation | Client + admin |
| Formulaire de contact | Admin |

Gabarit commun : logo, couleur de marque, coordonnées, numéro RBQ si plomberie, lien vers le compte.

---

## 9. Intégration Stripe — détails

- Utiliser l'API Stripe la plus récente prise en charge par le SDK installé.
- Fichiers : `lib/stripe.ts` (client serveur), `app/api/stripe/webhook/route.ts` (runtime Node, lit le corps brut pour vérifier la signature).
- Événements à écouter : `checkout.session.completed`, `checkout.session.expired`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`.
- Pour chaque appel qui crée un paiement ou un remboursement, passer une **clé d'idempotence** (`idempotencyKey: \`${bookingId}-${kind}-${version}\``).
- Méthodes de paiement : laisser Stripe choisir les méthodes activées dans le tableau de bord (cartes, Apple Pay, Google Pay).
- Descripteur de relevé bancaire : nom de l'entreprise.
- **Tests en mode test seulement** jusqu'à la phase de mise en ligne, avec la CLI Stripe : `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
- Cartes de test à couvrir : `4242 4242 4242 4242` (succès), `4000 0025 0000 3155` (authentification 3D Secure requise), `4000 0000 0000 9995` (fonds insuffisants).

---

## 10. Variables d'environnement (`.env.local`, et `.env.example` committé sans valeurs)

```
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STRIPE_SECRET_KEY=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_WEBHOOK_SECRET=
RESEND_API_KEY=
EMAIL_FROM=
ADMIN_NOTIFICATION_EMAIL=
CRON_SECRET=
```
Valider ces variables au démarrage avec Zod (`lib/env.ts`) : l'application doit refuser de démarrer s'il en manque une.

---

## 11. Qualité, SEO, accessibilité

- **SEO local** : métadonnées par page, Open Graph, `sitemap.xml`, `robots.txt`, données structurées JSON-LD `LocalBusiness` + `Service` (nom, zone desservie, téléphone, heures). Titres du type « Déménagement à Trois-Rivières — [Entreprise] ».
- **Performance** : images via `next/image`, pages publiques en rendu statique/ISR, objectif Lighthouse ≥ 90 partout sur mobile.
- **Accessibilité** : WCAG 2.1 AA — contrastes, labels, navigation au clavier, messages d'erreur lisibles par lecteur d'écran.
- **Mobile d'abord** : la majorité des clients réserveront depuis un téléphone. Bouton d'appel cliquable (`tel:`) visible dans l'en-tête sur mobile.
- **Gestion d'erreurs** : pages 404 et 500 personnalisées ; erreurs serveur journalisées (console + `audit_log` pour les erreurs de paiement).
- Code : ESLint + Prettier, aucun `any`, composants serveur par défaut, `"use client"` seulement si nécessaire.

### Structure de dossiers attendue
```
app/
  (public)/  page.tsx, services/[slug]/, reserver/, tarifs/, contact/, conditions/, confidentialite/
  (auth)/    connexion/, inscription/, mot-de-passe-oublie/
  compte/
  admin/
  api/stripe/webhook/, api/cron/expire-bookings/, api/cron/reminders/
components/  ui/ (shadcn), booking/, admin/, layout/
lib/         pricing.ts, stripe.ts, supabase/{server,client,admin}.ts, env.ts,
             booking-transitions.ts, invoices.ts, email/, validation/
emails/      gabarits React Email
supabase/    migrations/, seed.sql
tests/       unit/, e2e/
```

---

## 12. Plan de travail par phases (s'arrêter après chacune)

**Phase 1 — Fondations**
Init Next.js + TS + Tailwind + shadcn, ESLint/Prettier, `lib/env.ts`, structure de dossiers, `.env.example`, `README.md` (comment lancer en local), `DECISIONS.md`, `CLAUDE.md` court qui renvoie vers ce manuel.
✅ Je teste : `pnpm dev` démarre, page d'accueil vide s'affiche.

**Phase 2 — Base de données**
Migrations (tables, enums, triggers, `is_admin()`, RLS, buckets Storage), `seed.sql`, types TypeScript générés (`supabase gen types`).
✅ Je teste : `supabase db reset` passe sans erreur ; tableau des politiques RLS fourni.

**Phase 3 — Logique de prix**
`lib/pricing.ts` + tests Vitest de tous les cas du §4.1.
✅ Je teste : `pnpm test` tout vert.

**Phase 4 — Site public**
Mise en page, en-tête/pied de page, accueil, pages services avec calculateur, tarifs, contact, pages légales (brouillons), SEO.
✅ Je teste : navigation complète sur mobile et ordinateur.

**Phase 5 — Authentification et compte**
Inscription, connexion, lien magique, mot de passe oublié, middleware, page compte (vide pour l'instant), script `make-admin`.

**Phase 6 — Réservation + dépôt Stripe**
Formulaire en étapes, calcul des disponibilités, création de réservation côté serveur, Checkout du dépôt avec carte enregistrée, webhook idempotent, page de confirmation, expiration automatique.
✅ Je teste : réservation complète avec la carte 4242 en local avec `stripe listen`.

**Phase 7 — Administration**
Tableau de bord, calendrier, gestion des réservations et transitions, saisie des heures, aperçu et facturation finale (débit hors session, gestion des échecs, remboursements), services, disponibilités, paramètres, exports CSV.
✅ Je teste : les 3 cartes de test du §9 de bout en bout.

**Phase 8 — Factures PDF et courriels**
Génération PDF (numérotation séquentielle, TPS/TVQ, mentions légales), stockage, tous les courriels du §8, rappels 24 h, fichier .ics.

**Phase 9 — Finition**
Compte client complet (annulation, solde dû, Customer Portal, suppression de compte), bandeau témoins, accessibilité, Lighthouse, tests Playwright du parcours « réserver → payer dépôt → admin facture → client télécharge facture ».

**Phase 10 — Mise en ligne**
Me donner une **liste d'étapes numérotées** à faire moi-même :
1. Créer le projet Supabase de production, lier la CLI, pousser les migrations (`supabase db push`), exécuter le seed.
2. Configurer Auth Supabase : URL du site, URL de redirection, gabarits de courriel en français, SMTP Resend.
3. Créer le projet Vercel depuis le dépôt GitHub, ajouter les variables d'environnement, configurer les Cron Jobs.
4. Connecter le nom de domaine à Vercel ; vérifier le domaine dans Resend (SPF, DKIM).
5. Stripe en mode production : clés live, créer le endpoint webhook `https://[domaine]/api/stripe/webhook` avec les événements du §9, copier le secret, activer le Customer Portal.
6. Créer mon compte admin avec `pnpm make-admin`.
7. Faire une vraie réservation à 1 $ (service de test caché) puis la rembourser.

---

## 13. Ce que Claude Code ne doit PAS faire

- Inventer des avis clients, des certifications, des années d'expérience ou des chiffres.
- Mettre des clés secrètes dans le code ou dans un fichier committé.
- Calculer un montant facturé côté client.
- Passer en clés Stripe live avant la phase 10.
- Ajouter une dépendance payante sans me le demander.
- Sauter les tests de la phase 3 ou les vérifications de signature du webhook.
