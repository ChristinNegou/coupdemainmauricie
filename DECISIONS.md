# Journal des décisions

Valeurs par défaut retenues lorsque le MANUEL laissait un champ `[À REMPLIR]`, et choix techniques notables.
Tout ceci est modifiable — dites-le et on ajuste.

## Informations d'entreprise (MANUEL §0)

| Champ                | Valeur retenue                                                           | Pourquoi                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nom de l'entreprise  | **Coup de Main Mauricie**                                                | Nom choisi par Claude : « donner un coup de main » décrit bien des services d'aide à l'heure (déménager, manutentionner, nettoyer), et « Mauricie » ancre le SEO local autour de Trois-Rivières. |
| Nom de domaine       | `coupdemainmauricie.ca`                                                  | **Proposition seulement — disponibilité non vérifiée.** À réserver avant la phase 10.                                                                                                            |
| Courriel             | `info@coupdemainmauricie.ca`                                             | Dépend du domaine ci-dessus.                                                                                                                                                                     |
| Téléphone            | 438-899-3164                                                             | Fourni dans le manuel.                                                                                                                                                                           |
| Zone desservie       | Trois-Rivières et environs, rayon 50 km                                  | Défaut du manuel.                                                                                                                                                                                |
| TPS / TVQ            | vides → taxes désactivées, mention « Fournisseur non inscrit aux taxes » | Défaut du manuel (petit fournisseur).                                                                                                                                                            |
| Licence RBQ          | vide → **plomberie désactivée** (`plumbing_enabled = false`)             | Obligatoire au Québec (§2.1).                                                                                                                                                                    |
| Couleur de marque    | `#1E40AF`                                                                | Défaut du manuel.                                                                                                                                                                                |
| Logo                 | Nom en texte                                                             | Défaut du manuel.                                                                                                                                                                                |
| Frais de déplacement | 0 $                                                                      | Défaut du manuel.                                                                                                                                                                                |
| Tarifs               | Défauts du tableau §0 (120/45, 55/50, 45/40, 95 $/h)                     | Défauts du manuel.                                                                                                                                                                               |

## Choix techniques

- **Next.js 16.5 (App Router)**, React 19, Tailwind CSS 4, TypeScript strict — dernières versions stables au 2026-12-10.
- **shadcn/ui** initialisé avec le préréglage par défaut `base-nova` (composants basés sur Base UI, utilitaire `cn` officiel de shadcn).
- **Zod 4** pour la validation (syntaxe `z.url()`, `z.email()`).
- **Validation des variables d'environnement** : `lib/env.ts` (serveur, protégé par `server-only`) est chargé au démarrage via `instrumentation.ts` ; s'il manque une variable, le serveur refuse de démarrer. `lib/env.public.ts` contient uniquement les variables `NEXT_PUBLIC_*` pour le navigateur.
- **Garde-fou Stripe** : hors production, `lib/env.ts` refuse les clés `sk_live_` / `pk_live_` (MANUEL §13).
- **`.env.local` de développement** : créé avec des valeurs factices (non commité) pour que `pnpm dev` démarre dès la phase 1. Elles seront remplacées par les vraies clés de test au fil des phases.
- **Infos d'entreprise statiques** dans `lib/site-config.ts` ; les paramètres modifiables par l'admin iront dans la table `settings` (phase 2).
- **Page d'accueil** placée dans le groupe de routes `app/(public)/` conformément à la structure §11.
- **pnpm 12** installé globalement (`npm i -g pnpm`) car absent de la machine.

## Phase 2 — Base de données

- **CLI Supabase** installée comme dépendance de dev (`supabase`, v3.5.0) ; config au nouveau format `supabase/config.jsonc` (project_id `coup-de-main-mauricie`, `site_url` = `http://localhost:3000`).
- **Pas de Docker** (impossible à installer sur la machine) : on n'utilise pas Supabase en local. Le développement se fait sur un **projet Supabase en ligne dédié au dev** (offre gratuite = 2 projets : un dev, un prod en phase 10). Commandes : `pnpm db:push` (migrations + seed), `pnpm db:reset` (dev seulement), `pnpm db:types`. Les migrations et le seed ont aussi été validés sur un PostgreSQL 17 jetable avec la RLS testée (anon, 2 clients, admin). Projet dev `coup-de-main-dev` créé et lié ; migrations + seed appliqués ; `lib/supabase/database.types.ts` généré depuis ce projet (`pnpm db:types`).
- **Seed ré-exécutable** (`on conflict do nothing`) : ne crée jamais de doublons et n'écrase pas les valeurs modifiées dans l'admin.
- **`services.slug`** : texte libre au format kebab-case (contrainte `CHECK`) plutôt qu'un enum fermé, pour permettre le service de test caché de la phase 10.
- **`profiles.email`** (ajout au schéma) : copie de `auth.users.email`, synchronisée par trigger, pour la liste des clients de l'admin et les courriels.
- **Le rôle n'est jamais lu des métadonnées d'inscription** : tout nouveau compte est `client` ; seul `pnpm make-admin` (phase 5) pourra le changer.
- **Profil modifiable par le client** : seulement `full_name`, `phone`, `preferred_language` (privilèges par colonne). `role`, `stripe_customer_id`, `default_payment_method_id`, `email`, `deleted_at` = serveur seulement.
- **Écritures financières et du cycle de vie** (`bookings`, `booking_photos`, `invoices`, `payments`, `stripe_events`, `audit_log`) : **serveur uniquement (service role)**, jamais directement depuis le navigateur, même pour l'admin. La RLS donne la lecture (client = ses lignes, admin = tout). L'admin peut écrire directement `services`, `availability_rules`, `blackout_dates`, `time_entries` et `settings`.
- **Privilèges SQL resserrés** : `revoke all` sur `public` pour `anon`/`authenticated`, puis GRANT minimaux (défense en profondeur en plus de la RLS). ⚠️ Toute nouvelle table devra recevoir ses GRANT explicites.
- **Numérotation** : table interne `document_counters` (par type et par année, fuseau America/Toronto). Le compteur est incrémenté dans la même transaction que l'insertion → factures `F-AAAA-NNNN` **sans trou** ; réservations `AAAA-NNNN`. Le numéro de facture est toujours attribué par la base et ne peut plus être modifié.
- **Une seule facture finale par réservation** (`invoices.booking_id` unique).
- **Suppression de compte (Loi 25)** : `bookings.client_id` est en `ON DELETE RESTRICT` → un client ayant des réservations ne peut pas être supprimé physiquement ; la phase 9 **anonymisera** le profil (et le courriel auth) au lieu de supprimer, ce qui conserve les factures.
- **Taxes** : contrainte en base — `taxes_enabled` ne peut être vrai que si les numéros TPS **et** TVQ sont remplis.
- **Plomberie** : la vue `public_settings` expose `plumbing_available = plumbing_enabled ET numéro RBQ non vide` ; c'est ce champ que le site doit utiliser (§2.1).
- **Disponibilités** : `weekday` 0 = dimanche … 6 = samedi (comme `Date.getDay()`) ; seed lundi-samedi 7 h-19 h, dimanche sans ligne = fermé ; **capacité par défaut : 4 réservations par jour** (non précisé au manuel).
- **`max_workers` par défaut** (non précisé au manuel) : déménagement 6, manutention 4, nettoyage 4, plomberie 1.
- **Storage** : buckets privés `invoices` (PDF, 10 Mo) et `booking-photos` (JPEG/PNG/WebP/HEIC, 5 Mo). **Aucune politique** sur `storage.objects` : seul le serveur lit/écrit et génère les URL signées après vérification des droits.
- **Responsable de la protection des renseignements personnels** (Loi 25) : nom **à fournir** (laissé vide), courriel `info@coupdemainmauricie.ca`. À remplir avant la mise en ligne (par défaut légal : la personne ayant la plus haute autorité dans l'entreprise, donc vous).

## Phase 3 — Logique de prix

- **`lib/pricing.ts`** : fonctions pures `computeEstimate()` et `computeFinalInvoice()` (+ briques testées séparément). Calculs 100 % en entiers (cents) ; taux de taxe convertis en entiers à 5 décimales (comme `numeric(6,5)` en base) pour un arrondi exact.
- **Arrondi « demi vers le haut »** appliqué à la main-d'œuvre (minutes × taux ÷ 60) **et** à chaque taxe ; TPS et TVQ calculées séparément sur le même sous-total.
- **Tranche d'arrondi** = `services.increment_minutes` (15 min par défaut), appliquée à la durée exacte : 2 h 00 min 30 s → 2 h 15.
- **Moins de travailleurs que le nombre inclus** (ex. 1 déménageur au lieu de 2) : le taux de base n'est **pas** réduit. À ajuster si vous préférez un rabais.
- **L'estimation** suit les mêmes règles que la facture (minimum + arrondi à la tranche), sans extras.
- **Frais de déplacement et extras sont taxables** (inclus dans le sous-total, comme dans la formule du manuel).
- **Dépôt** : tout le dépôt payé est appliqué à la facture ; solde négatif = montant à rembourser.
- **Entrées invalides** (montant non entier, 0 travailleur, fin avant début, pauses > durée…) → `PricingError` plutôt qu'un montant faux.
- **Vitest 5** ; `pnpm test:coverage` exige **100 %** de couverture sur `lib/pricing.ts` (échoue sinon).

## Phase 4 — Site public

- **Design** : une seule police, _Archivo_ (largeur variable : condensée pour titres et prix). Couleurs : bleu de marque `#1E40AF`, encre `#172033`, surface `#EEF2F8`, jaune « ruban » `#F5C518` réservé aux graduations. Élément signature : le **tableau de tarifs affiché** (accueil) et la **règle graduée au quart d'heure** (accueil, tarifs, calculateur) qui montre le minimum puis chaque tranche de 15 min.
- **Données publiques en cache** (`lib/data/public.ts`, `"use cache"`, 1 h) avec étiquettes `services`, `settings`, `availability` : l'admin (phase 7) rafraîchira le site immédiatement après une modification. Pages publiques pré-rendues en statique.
- **Plomberie** : absente de l'accueil, des tarifs, du sitemap, et `/services/plomberie` affiche la page 404 tant que `plumbing_available` est faux.
- **Statut 404** : avec Cache Components, une page introuvable sous `/services/…` est envoyée en **HTTP 200 + `noindex`** (comportement documenté de Next 16 : Google ne l'indexe pas). Un vrai 404 pourra être ajouté via le proxy à la phase 5.
- **Contenu rédactionnel des services** dans `lib/service-content.ts` (inclus, exemples) — **à relire par le propriétaire** ; les tarifs viennent toujours de la base. Page « À propos » volontairement sobre, à personnaliser.
- **Zone desservie** : exemples de villes affichés (Trois-Rivières, Bécancour, Nicolet, Shawinigan, Louiseville, Champlain) — à confirmer.
- **Témoignages** : aucune section tant qu'il n'y a pas de vrais avis (pas de table prévue pour l'instant).
- **Calculateur** : affichage seulement (même fonction `computeEstimate`), heures par pas de 30 min jusqu'à 12 h ; le bouton transmet service, travailleurs et heures à `/reserver` (pré-remplissage en phase 6).
- **`/reserver`** : page provisoire (« appelez-nous ») jusqu'à la phase 6, non indexée.
- **Formulaire de contact** : validation Zod partagée client/serveur (React Hook Form), piège à robots (champ caché `website`), **5 messages/heure par IP hachée**. Limitation de débit stockée en base (table `rate_limits` + fonction `check_rate_limit()`, service role seulement) car les fonctions Vercel ne partagent pas de mémoire.
- **Courriel de contact** : texte brut via Resend (gabarit React Email en phase 8). **En développement avec la clé factice `re_remplacer…`, le courriel est affiché dans la console** au lieu d'être envoyé.
- **Pages légales** : brouillons marqués « À faire valider par un juriste », générés à partir des paramètres réels (délai d'annulation, taxes, frais, RBQ). Responsable Loi 25 : « la personne ayant la plus haute autorité » tant que le nom n'est pas fourni.
- **SEO** : métadonnées et URL canoniques par page, Open Graph, `sitemap.xml`, `robots.txt` (exclut `/admin`, `/compte`, `/api/`, `/reservation/`), JSON-LD `LocalBusiness` (accueil, heures tirées de `availability_rules`) et `Service` (pages services).
- **Composants shadcn** ajoutés : card, input, textarea, label, accordion, badge, table, separator. Menu mobile fait maison (le composant `sheet` voulait écraser `button.tsx`).
- **Incident d'installation** : `lucide-react` était incomplet (chemin trop long sous Windows lors d'une installation interrompue) ; corrigé par `pnpm install --force`.

## Phase 5 — Authentification et compte

- **`@supabase/ssr`** (cookies) ; clients `lib/supabase/server.ts` (session), `client.ts` (navigateur), `admin.ts` (service role, serveur seulement), `public.ts` (anonyme, pages publiques en cache).
- **Proxy (`proxy.ts`, ex-middleware en Next 16)** : rafraîchit la session et protège `/compte` et `/admin` (rôle vérifié en base). Il ne tourne **que** sur les routes qui lisent la session (compte, admin, auth, réservation) : les pages publiques restent statiques.
- **Double vérification** : chaque page protégée et chaque action serveur revérifie via `lib/auth.ts` (`requireUser`, `requireAdmin`), jamais seulement le proxy (MANUEL §7.4).
- **Lien « Connexion / Mon compte »** de l'en-tête : déterminé dans le navigateur par la présence du cookie de session (simple indice d'affichage) pour garder les pages publiques statiques.
- **Lien magique** réservé aux comptes existants (`shouldCreateUser: false`) : l'inscription exige nom et téléphone. Réponse identique que l'adresse existe ou non (on ne révèle pas les comptes inscrits) ; même principe pour « mot de passe oublié ».
- **Route `/auth/confirm`** : accepte les deux formats de lien Supabase (`?code=` par défaut, `?token_hash=&type=` pour les gabarits personnalisés de la phase 10).
- **Redirections** : le paramètre `suivant` n'accepte que des chemins internes (pas de redirection ouverte vers un autre site).
- **Mots de passe** : 8 caractères minimum. **Limitation** : 10 tentatives de connexion et 5 envois de courriels (inscription, lien, réinitialisation) par 15 min et par IP hachée, en plus des limites de Supabase.
- **`pnpm make-admin <courriel> [--retirer]`** : script TypeScript exécuté directement par Node 22 (`--experimental-strip-types`), sans dépendance ajoutée ; inscrit l'action dans `audit_log`. Le compte doit exister.
- **Page `/compte`** : profil + « aucune réservation » + déconnexion (contenu complet en phase 9). **Page `/admin`** : coquille protégée (contenu en phase 7).
- **Tests faits** contre le projet dev avec un utilisateur jetable (supprimé ensuite) : visiteur → 307 vers /connexion ; client → /compte 200, /admin refusé ; après `make-admin` → /admin 200 ; `role` des métadonnées ignoré ; `suivant=//evil.com` neutralisé.

## Phase 6 — Réservation et dépôt Stripe

- **Capacité** : une journée compte les réservations `requested`, `confirmed`, `in_progress`, `completed`, `payment_due`, `paid` et les `pending_payment` de **moins de 30 min** (fonction `booking_counts_toward_capacity`). La création passe par `create_pending_booking()` (service role seulement) avec un **verrou par date** : deux clients ne peuvent pas prendre la dernière place en même temps (`day_full`).
- **Plages horaires** : toutes les **30 min** ; la plage doit commencer au moins `min_notice_hours` après maintenant **et** finir (début + heures estimées) avant la fermeture. Fuseau `America/Toronto` (heure d'été gérée). Le calendrier affiche les jours fermés, complets, bloqués, hors délai ou hors horizon.
- **Disponibilités publiques** : `get_booked_counts()` ne révèle que le **nombre** de réservations par jour (pas les clients) ; 120 jours maximum par appel. Règles et dates bloquées en cache 1 h (étiquette `availability`) ; les compteurs ne sont jamais mis en cache.
- **Validation serveur** (MANUEL §2.4) : service, paramètres et disponibilités relus **frais** en base ; schéma Zod partagé (`lib/validation/booking.ts`) + règles du service (min. d'heures, max. de travailleurs, 2 adresses) ; heures estimées entre le minimum et **12 h**, par 30 min ; code postal canadien. Estimation et dépôt recalculés côté serveur ; un **instantané des taux** (`rate_snapshot`) est gardé sur la réservation.
- **Étape « Lieu »** : étage, ascenseur et stationnement sont regroupés dans `access_notes` (pas de nouvelles colonnes).
- **Connexion pendant la réservation** : l'étape « Coordonnées » intègre les formulaires d'inscription et de connexion existants, avec retour à `/reserver`. La progression est gardée dans `sessionStorage` (sauf photos et case des conditions, à refaire).
- **Stripe Checkout** (page hébergée) pour le dépôt : `setup_future_usage = off_session` (carte enregistrée pour le solde), `metadata.booking_id`, `locale fr-CA`, expiration **31 min** (minimum Stripe 30 min), clé d'idempotence `{booking_id}-deposit-checkout-1`. Un client Stripe est créé par profil (clé `customer-{profile_id}`). La carte devient le moyen de paiement par défaut du client (Stripe + `profiles.default_payment_method_id`).
- **Encaissement du dépôt** fait à deux endroits, de façon idempotente : le **webhook** (`checkout.session.completed`) et la page **`/reservation/confirmee`** (si le webhook tarde). La page revérifie la session auprès de Stripe et que la réservation appartient bien à l'utilisateur.
- **Webhook** `/api/stripe/webhook` : signature vérifiée sur le corps brut ; chaque événement inscrit dans `stripe_events`, ignoré s'il est déjà traité ; en cas d'erreur → 500 (Stripe réessaie) et entrée `stripe.webhook_error` dans `audit_log`. `payment_intent.*` et `charge.refunded` sont reçus mais traités en phase 7.
- **Transitions** : une seule fonction serveur (`lib/booking-transitions.ts`) applique la table de `lib/booking-status.ts`, avec mise à jour conditionnelle (`WHERE status = ancien`) et trace dans `audit_log`.
- **Expiration** : principalement par l'événement Stripe `checkout.session.expired`. En secours, `/api/cron/expire-bookings` (protégé par `Authorization: Bearer CRON_SECRET`) ferme les sessions de plus de 30 min ; si une session s'avère payée, le dépôt est encaissé au lieu d'expirer. **Planification** : Vercel Hobby ne permet qu'une tâche par jour → appel toutes les 15 min via **Supabase pg_cron + pg_net** à configurer en phase 10.
- **Paiement après expiration** (cas limite) : la réservation reste expirée et une entrée `booking.deposit_paid_after_expiry` est créée dans `audit_log` pour remboursement manuel (écran admin en phase 7).
- **Photos** : envoyées **directement** du navigateur vers le bucket privé `booking-photos` par URL signées (limite de 4,5 Mo du corps des requêtes Vercel), puis vérifiées (existence, propriété, 5 max.) avant l'insertion dans `booking_photos`. JPEG, PNG, WebP, HEIC ; 5 Mo chacune.
- **Limitation** : 10 tentatives de réservation par heure et par IP hachée.
- **Libellé sur le relevé bancaire** : à régler dans le tableau de bord Stripe (Paramètres → Données publiques), pas dans le code.
- **`CRON_SECRET`** : valeur aléatoire générée dans `.env.local` (fichier non versionné).
- **Tests faits** : fonctions SQL sur Postgres local (capacité, `day_full`, dimanche/date bloquée, attente expirée) ; webhook contre le projet dev avec un utilisateur jetable : sans signature → 400, mauvaise signature → 400, `completed` → réservation `requested` + paiement `succeeded`, rejeu → ignoré, `expired` → réservation `expired` + paiement `failed` ; cron sans secret → 401. Tout a été supprimé ensuite (compteur de numéros remis à sa valeur).

## Changement de modèle (demande du propriétaire, 2026-12-10) — remplace le dépôt du MANUEL §4

Choix du propriétaire : **prix fixe payé en entier à la réservation** et **compte facultatif**.

- **Paiement** : le client paie le **prix complet** (durée choisie × taux, + frais de déplacement et taxes s'il y a lieu) par Stripe Checkout au moment de réserver. Le montant est calculé côté serveur (MANUEL §2.4 inchangé). Type de paiement `full`.
- **Prix fixe, aucun ajustement** : le prix payé est final, même si le travail dure plus ou moins longtemps. Plus de carte enregistrée (`setup_future_usage` retiré), plus de solde à débiter. La saisie des heures et la facture finale de la phase 7 deviennent un simple reçu ; les colonnes et fonctions prévues pour le solde (`computeFinalInvoice`, statut `payment_due`) restent en place mais ne servent plus.
- **Argent** : versé directement dans le compte Stripe de l'entreprise (compte Stripe standard, pas de Stripe Connect). Les virements vers le compte bancaire suivent le calendrier réglé dans Stripe (Paramètres → Virements).
- **Réservation sans compte** : nom, courriel et téléphone sont demandés à l'étape « Coordonnées » et enregistrés sur la réservation (`contact_name`, `contact_email`, `contact_phone`). `client_id` devient facultatif. Un client connecté voit ses coordonnées pré-remplies et la réservation est liée à son compte. Le courriel est pré-rempli dans Stripe pour le reçu.
- **Page de confirmation** accessible sans compte : la preuve est l'identifiant de session Stripe (impossible à deviner), revérifié auprès de Stripe ; seuls numéro, service, date et montant sont affichés (pas d'adresse).
- **Photos sans compte** : acceptées seulement si les fichiers existent dans le dossier de la réservation (donc envoyés avec les URL signées remises à la création) et tant que le paiement est en attente.
- **Ancien « dépôt » des services** → renommé `late_cancel_fee_cents` : **frais d'annulation tardive** (100 $ déménagement, 50 $ manutention et nettoyage, 75 $ plomberie). Annulation plus de `cancellation_hours` avant → remboursement complet ; après → ces frais sont retenus, le reste remboursé. Refus par l'admin → remboursement complet. **À confirmer par le propriétaire.**
- Colonnes renommées : `bookings.estimate_cents` → `price_cents`, `bookings.deposit_cents` → `late_cancel_fee_cents` (frais figés au moment de la réservation).
- **Échec de création du paiement Stripe** : la réservation passe immédiatement à `expired` pour libérer la place.
- **Textes mis à jour** : accueil, tarifs (exemple chiffré calculé depuis la base), pages services, calculateur, FAQ, conditions (brouillon, toujours à faire valider par un juriste), À propos.
- **Plus tard** (phase 8–9) : lien de suivi/annulation par courriel pour les réservations sans compte ; rattacher les réservations sans compte à un compte créé ensuite avec le même courriel.

## Phase 7 — Administration (adaptée au prix fixe)

- **Pas de saisie d'heures ni de facturation finale** : le prix est fixe et déjà payé. « Terminer le travail » fait passer la réservation à `completed` puis automatiquement à `paid`. Pas de débit hors session ni de lien de paiement du solde (inutile dans ce modèle). Les cartes de test 3D Secure (`4000 0025 0000 3155`) et fonds insuffisants (`4000 0000 0000 9995`) se testent maintenant sur la page Stripe Checkout de la réservation.
- **Remboursements** (`lib/payments/refunds.ts`) : montant remboursable = payé − remboursements en cours ou réussis ; jamais plus. Clé d'idempotence `{booking}-refund-{n}-{montant}` (un double clic ne rembourse pas deux fois). Chaque remboursement est une ligne `payments` (`kind = refund`) + une entrée `audit_log` avec le motif.
  - **Refus** → remboursement complet automatique.
  - **Annulation par l'admin** : au choix « selon la politique » (complet si ≥ `cancellation_hours` avant, sinon frais d'annulation tardive retenus — `lib/cancellation.ts`, testé), « complet » ou « aucun ».
  - **Remboursement libre** (total ou partiel, motif obligatoire), sans changer le statut.
  - Si le remboursement échoue après un refus ou une annulation, le statut est quand même enregistré et l'admin est invité à rembourser depuis le bouton « Rembourser ».
- **Webhook** : `charge.refunded` synchronise les remboursements (y compris ceux faits directement dans le tableau de bord Stripe) ; `refund.updated` / `refund.failed` mettent à jour leur statut. **À ajouter aux événements du point de terminaison webhook en production** (phase 10).
- **Reprogrammation** : fonction SQL `reschedule_booking()` (même verrou par date et même contrôle de capacité que la création, sans compter la réservation elle-même) ; heures d'ouverture vérifiées ; le préavis minimum ne s'applique pas à l'admin. Le prix ne change pas.
- **Sécurité** : chaque page, action et export admin revérifie le rôle (`requireAdmin` / `getAdminOrNull`) en plus du proxy. Les écritures sur services, disponibilités et paramètres passent par la **session de l'admin** (RLS `is_admin()` appliquée en plus) ; les réservations et paiements par le service role après vérification. Toute modification est inscrite dans `audit_log`.
- **Saisie des montants** : texte converti en cents sans virgule flottante (`lib/money-input.ts`, testé) ; taux de taxe saisis en % (`9,975`) convertis par manipulation de chaîne.
- **Cache** : après modification des services, paramètres ou disponibilités, `updateTag()` met à jour immédiatement le site public.
- **Clients** : regroupés par courriel (avec ou sans compte) ; total dépensé = paiements − remboursements.
- **Calendrier** : vues semaine et mois, réservations demandées, confirmées, en cours, terminées et payées, colorées par service.
- **Exports CSV** (Excel Québec) : séparateur `;`, montants `123,45`, BOM UTF-8, protection contre l'injection de formules. Paiements (par date du paiement, remboursements en négatif) et réservations (par date du rendez-vous).
- **Tableau de bord** : rendez-vous du jour et des 7 prochains jours, demandes à traiter, revenus nets du mois (reçus − remboursés), alertes des 14 derniers jours (paiement après expiration, erreurs webhook, échecs de création de paiement).
- **Next 16** : `await io()` au début de `getCurrentUser()` (le client Supabase lit l'heure, interdit pendant un prérendu) ; `formatLongDate` déplacée dans `lib/format.ts` (elle était dans un fichier client, ce qui cassait la page de confirmation et la fiche admin).
- **Tests faits** (projet dev + Stripe **mode test**, utilisateur admin jetable supprimé ensuite) : visiteur et client refusés ; toutes les pages admin 200 ; confirmer → reprogrammer (dimanche refusé) → démarrer → terminer (`paid`) ; remboursement trop élevé refusé, partiel 10 $ ; refus sans motif refusé puis refus → remboursé 90 $ ; annulation lointaine → 90 $ ; annulation tardive → 40 $ (90 − 50 de frais) ; export CSV ; période invalide → 400. Des paiements et remboursements de test restent visibles dans le tableau de bord Stripe (mode test, métadonnée `e2e: phase7`).

## Correctif — « Could not validate `instant` » (navigation instantanée, Next 16)

- **Cause** : `components/ui/accordion.tsx` (shadcn) n'avait pas `"use client"`. La page d'accueil (composant serveur) importait donc directement l'accordéon de Base UI dans `node_modules`, et la validation des navigations instantanées de Next 16 (mode dev) ne trouvait pas ce module. Ajout de `"use client"` au fichier.
- **Règle** : un composant serveur ne doit pas afficher directement un composant Base UI (`<Button>`, `<Input>`…). Utiliser `buttonVariants` sur un `<button>`/`<Link>`, ou un composant client. Corrigé aussi dans `/compte` (bouton « Se déconnecter »).
- **Pages services** : le paramètre `slug` est maintenant lu sous `<Suspense>`, ce qui supprime l'avertissement « URL data outside of Suspense » et rend la navigation instantanée. Les pages restent entièrement pré-générées.
- Vérifié avec un navigateur piloté : 10 navigations entre les pages publiques, aucune erreur dans la console.
- Textes de l'accueil et description du site mis à jour (« prix fixe » au lieu de « facturation au quart d'heure »).

## Phase 8 — Factures PDF et courriels

- **Facture = reçu de paiement** : comme le client paie le prix fixe en entier à la réservation, la facture est émise au moment du paiement (webhook ou page de confirmation, le premier qui fait la transition `pending_payment → requested`). Elle est recalculée à partir des tarifs figés dans la réservation (`rate_snapshot`) et **refusée si le total ne correspond pas exactement au montant payé**. `deposit_applied_cents` = montant payé, `balance_cents` = 0.
- **Numérotation** : `F-AAAA-NNNN` attribuée par un déclencheur en base ; un échec d'insertion annule aussi l'incrément (pas de trou).
- **Mentions** : nom de l'entreprise, ville, téléphone, courriel, site ; numéros TPS/TVQ si taxes activées, sinon « Fournisseur non inscrit aux taxes » ; licence RBQ seulement pour la plomberie. **Aucune adresse postale** n'est affichée tant qu'elle n'est pas fournie (à compléter par le propriétaire si souhaité).
- **Remboursement après facture** (refus, annulation) : la facture reste ; les remboursements figurent dans les paiements et l'export CSV. Pas de note de crédit PDF pour l'instant (à prévoir si les taxes sont activées).
- **Stockage** : bucket privé `invoices/{booking_id}/{numéro}.pdf`. Téléchargement par `/factures/{booking_id}` : admin ou client propriétaire seulement, URL signée de 5 min. Les clients sans compte reçoivent le PDF en pièce jointe.
- **Bibliothèques** : `@react-pdf/renderer` 4.9 (police Helvetica intégrée ; l'espace fine insécable est remplacée car absente de la police) et `react-email` 6 (les paquets `@react-email/components` sont désormais obsolètes, on utilise le paquet principal).
- **Courriels envoyés** (MANUEL §8 adapté au prix fixe) : paiement reçu (client, facture jointe + admin), confirmation (`.ics`), nouvelle date (`.ics` avec `SEQUENCE` incrémentée pour remplacer l'événement), refus, annulation (client + admin), remboursement manuel, rappel de la veille. **Non applicable** : « facture finale » et « échec de paiement du solde » (il n'y a plus de solde). Le courriel du formulaire de contact existait déjà.
- **Motifs admin** (refus, annulation, remboursement) : restent internes, jamais copiés dans les courriels au client.
- **Fiabilité** : un échec d'envoi ne bloque jamais l'action (paiement, confirmation…) ; il est consigné (`email.failed`) et visible dans l'historique de la réservation, comme chaque envoi réussi. Les courriels des actions admin partent après la réponse (`after()`).
- **Refus ou annulation dont le remboursement Stripe échoue** : le client est quand même avisé du montant prévu ; l'admin termine le remboursement avec « Rembourser ».
- **Rappel de la veille** : `/api/cron/send-reminders` (Bearer `CRON_SECRET`), réservations `confirmed` pour le lendemain (heure de Montréal). Chaque réservation est réservée (`reminder_sent_at`) avant l'envoi, donc jamais deux rappels ; remise à zéro en cas d'échec d'envoi ou de reprogrammation. **Planification** : une fois par jour vers 10 h (Vercel Cron, 1 tâche/jour autorisée en Hobby, ou pg_cron) — à configurer en phase 10.
- **Reply-To** des courriels : `ADMIN_NOTIFICATION_EMAIL` (les clients peuvent répondre directement).
- **Délai de remboursement annoncé** : « 5 à 10 jours ouvrables, selon votre banque » (délai indiqué par Stripe).
- **Reporté à la phase 9** : liste « Mes réservations » du compte client avec téléchargement des factures ; lien de suivi/annulation pour les clients sans compte.
- **Tests faits** : unitaires (fichier .ics, calcul de facture, rendu PDF, 9 courriels : objet, numéro, échappement HTML, RBQ, lien compte) ; bout en bout sur le projet Supabase de dev avec un serveur isolé : webhook → réservation `requested`, facture `F-2026-0001` + PDF stocké + lien paiement, courriels client/admin (PDF joint) ; événement rejoué → ni 2e facture ni 2e courriel ; téléchargement sans connexion → 401, admin → URL signée qui sert le PDF ; confirmation → courriel + `.ics` ; cron sans secret → 401, rappel envoyé puis 0 au 2e passage ; reprogrammation → rappel réinitialisé + courriel ; annulation → courriels client et admin. Tout a été supprimé ensuite (compteurs remis à leur valeur).

## Phase 9 — Finition

- **Compte client** (`/compte`) : réservations à venir (demandée, confirmée, en cours) et passées/annulées, avec badge de statut ; les réservations non payées ou expirées sont masquées. Fiche `/compte/reservations/[id]` : détails, paiement, remboursements, facture PDF, annulation. Modification du nom et du téléphone (le courriel reste celui de connexion).
- **Annulation par le client** (compte ou lien de suivi) : possible pour les statuts `requested` et `confirmed`, avant l'heure du rendez-vous. Le remboursement applicable (politique : complet si au moins `cancellation_hours` avant, sinon prix moins les frais d'annulation tardive) est **affiché avant la confirmation** et **recalculé côté serveur** au moment d'annuler. Si Stripe refuse le remboursement, l'annulation reste valide, l'échec est inscrit (`payment.refund_failed`) et le client est avisé que l'équipe le traitera.
- **Lien « Gérer ma réservation »** (`/suivi/[id]?t=…`) : pour tous les clients, avec ou sans compte. Jeton = HMAC-SHA256 de l'identifiant avec `BOOKING_LINK_SECRET` (nouvelle variable, 32 caractères ou plus, générée dans `.env.local` ; **à ajouter dans Vercel**). Le lien n'expire pas (comme un numéro de suivi) ; il ne permet que voir, télécharger la facture et annuler selon la politique. Page non indexée, `Referrer-Policy: no-referrer`, annulation limitée à 10 par heure. Présent dans tous les courriels au client et sur la page de confirmation.
- **Non applicable au prix fixe** : « payer un solde dû » et Stripe Customer Portal (aucune carte n'est enregistrée).
- **Suppression du compte** (Loi 25) : `anonymize_client(user_id)` (migration `…_client_account.sql`, service role seulement). Refusée s'il reste une réservation active (`pending_payment`, `requested`, `confirmed`, `in_progress`). Sinon : réservations dissociées du compte, nom remplacé par « Client supprimé », courriel, téléphone, adresses, description et notes effacés, courriels retirés de l'historique ; photos supprimées du stockage ; compte de connexion supprimé. Les factures PDF sont conservées (obligations fiscales). Confirmation en écrivant « SUPPRIMER » ; limité à 5 essais par heure.
- **Témoins** : le site ne dépose que des témoins nécessaires (session, sécurité) → avis d'information avec « J'ai compris », sans fausse case « Refuser ». Rendu dans le HTML initial et masqué par un petit script avant l'affichage s'il a déjà été vu (aucun impact sur le LCP ni la mise en page). Choix gardé dans `localStorage`, pas dans un témoin. Si un outil de mesure d'audience est ajouté, il devra attendre un consentement explicite (ajouter « Refuser »).
- **Accessibilité** : Lighthouse Accessibilité 100 sur les pages mesurées. Corrigé : `<dl>` invalide du calculateur ; FAQ de l'accueil en `<details>` natifs (sans JavaScript, utilisables au clavier).
- **Performance (Lighthouse mobile, mesuré en local)** : accueil 94, tarifs 92, page service 92, connexion 91, contact 89, réserver ≈ 80 ; CLS 0 partout. Corrigé : police réduite au sous-ensemble `latin` (le français y est couvert ; −88 Ko), zones de chargement à hauteur réservée (plus de sauts de mise en page), avis des témoins dans le HTML initial, menu mobile sous `<Suspense>`. `/reserver` reste sous 90 à cause du formulaire interactif (exécution de React simulée sur un téléphone lent) ; **à remesurer sur le site en ligne à la phase 10** (CDN Vercel).
- **SEO 63 sur `/connexion`** : voulu (page `noindex`).
- **Tests Playwright** (`pnpm test:e2e`) : compile dans `.next-e2e` (n'écrase pas le dossier de `pnpm dev`) et sert sur le port 3200, avec le Chrome installé. Parcours : connexion client → réservation (formulaire réel) → **paiement réel sur Stripe Checkout en mode test** (carte 4242) → page de confirmation → réservation visible dans le compte → l'admin confirme et télécharge la facture PDF → le client la télécharge, ne peut pas lire une autre facture, puis annule avec remboursement → lien de suivi (valide, faux jeton refusé) → suppression du compte, reconnexion impossible. Utilisateurs jetables créés puis supprimés, réservations, factures et paiements effacés, compteurs remis (`global-teardown`). Les paiements et remboursements de test restent visibles dans Stripe (mode test). En mode production, l'envoi de courriel échoue avec la clé Resend factice : c'est attendu et n'arrête pas le parcours.
- **Avertissement** : ne pas créer de réservation pendant que `pnpm test:e2e` tourne (le compteur de numéros est remis à sa valeur de départ à la fin).

## Phase 10 — Mise en ligne (préparation)

- **Guide** : `docs/MISE-EN-LIGNE.md`, étapes numérotées à faire par le propriétaire (MANUEL §12).
- **Tâches planifiées** : les deux routes (`expire-bookings` toutes les 15 min, `send-reminders` chaque jour à 15 h UTC) sont appelées par **Supabase pg_cron + pg_net**, et non par Vercel Cron (Vercel Hobby limite la fréquence à une fois par jour). Script `supabase/production/cron.sql`, à exécuter une seule fois sur le projet de production, hors migrations (il contient le domaine). Le secret est rangé dans **Supabase Vault**, pas en clair dans la tâche. Pas de `vercel.json`.
- **Gabarits de courriel d'authentification** en français (`supabase/templates/`) avec liens `token_hash` vers `/auth/confirm` (connexion côté serveur, compatible avec tous les navigateurs et appareils). SMTP Resend obligatoire en production (l'envoi intégré de Supabase est limité à quelques courriels par heure).
- **Variables Vercel** : uniquement pour l'environnement Production ; nouvelles valeurs pour `CRON_SECRET` et `BOOKING_LINK_SECRET` (jamais celles du dev). Clés `live` interdites en Preview.
- **Customer Portal Stripe** : non configuré (aucune carte enregistrée avec le prix fixe).
- **Réservation de test à 1 $** (MANUEL §12, étape 7) : plutôt qu'un service caché permanent, modification temporaire d'un service existant (taux 1 $, minimum 1 h), puis refus de la réservation (remboursement automatique) et retour aux valeurs d'origine. Aucun code de « service de test » qui pourrait rester actif par erreur.
- **Sécurité CLI** : après `db push` vers la production, relier immédiatement la CLI au projet de dev (`pnpm db:reset` agit sur le projet lié).
- **pnpm 12 sur Vercel** : en mode CI, tout paquet avec un script de build non listé dans `allowBuilds` (`pnpm-workspace.yaml`) fait échouer l'installation. `esbuild` (via react-email et vitest) y est mis à `false` : son script ne fait que vérifier le binaire, déjà fourni par le paquet de plateforme. Tout nouveau paquet signalé par `ERR_PNPM_IGNORED_BUILDS` doit y être ajouté (`true` ou `false`).
