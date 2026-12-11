# Mise en ligne — Coup de Main Mauricie

Étapes à faire **dans l'ordre**. Comptez environ 2 h, plus le délai de propagation DNS (de quelques minutes à 24 h).

Partout ci-dessous, remplacez `coupdemainmauricie.ca` par votre domaine s'il est différent.

---

## Variante : démarrer sans nom de domaine (adresse `.vercel.app`)

Le site fonctionne avec l'adresse fournie par Vercel (ex. `https://coupdemainmauricie.vercel.app`), avec trois limites :

- **Courriels** : Resend n'envoie à n'importe quelle adresse qu'avec un domaine vérifié. Sans domaine, l'expéditeur `onboarding@resend.dev` n'envoie **qu'à l'adresse de votre compte Resend** : les clients ne reçoivent ni confirmation ni facture, et l'inscription par courriel ne fonctionne que pour vous.
- **Paiements** : gardez les clés Stripe **test** tant que les clients ne peuvent pas recevoir de courriel. Passez en live en même temps que le domaine.
- **Référencement** : attendez le domaine pour Google Search Console et la fiche Google Business, sinon il faudra tout refaire.

Réglages pour cette variante :

1. Adresse : utilisez l'adresse **de production** du projet (Vercel → Settings → Domains, sans suite de caractères aléatoires). Les adresses propres à chaque déploiement changent et sont protégées par mot de passe.
2. Vercel : `NEXT_PUBLIC_SITE_URL` = cette adresse ; `EMAIL_FROM` = `Coup de Main Mauricie <onboarding@resend.dev>` ; `ADMIN_NOTIFICATION_EMAIL` = l'adresse de votre compte Resend ; clés Stripe `sk_test_`/`pk_test_` ; puis redéployez.
3. Supabase (étape 2) : Site URL et Redirect URLs avec l'adresse `.vercel.app`. SMTP Resend avec l'expéditeur `onboarding@resend.dev`, ou laissez l'envoi intégré de Supabase (il n'envoie qu'aux membres de l'équipe du projet).
4. Webhook Stripe **en mode test** vers `https://<adresse>.vercel.app/api/stripe/webhook`, avec ses 7 événements ; son `whsec_` va dans Vercel.
5. Étapes 7 (`cron.sql` avec l'adresse `.vercel.app`) et 8 (compte admin) : inchangées.
6. Test avec la carte de test `4242 4242 4242 4242` au lieu de la réservation à 1 $.

**Le jour où vous achetez le domaine** : étapes 3 (Resend), 4 (Stripe live, nouveau webhook), 6 (domaine) ; mettez à jour `NEXT_PUBLIC_SITE_URL`, `EMAIL_FROM`, les clés Stripe et le `whsec_` dans Vercel ; changez Site URL et Redirect URLs dans Supabase ; recréez les tâches planifiées avec le nouveau domaine (`select cron.unschedule('expire-bookings'); select cron.unschedule('send-reminders');` puis relancer `cron.sql`) ; faites enfin l'étape 9.

---

## 0. Avant de commencer

1. **Relisez et validez le contenu** : pages Conditions, Confidentialité, À propos, FAQ, ainsi que les frais d'annulation tardive par service (100 $, 50 $, 50 $, 75 $ actuellement ; modifiables dans Admin → Services).
2. Ayez sous la main : le nom du **responsable de la protection des renseignements personnels** (Loi 25), vos numéros TPS/TVQ si vous êtes inscrit, votre numéro RBQ si vous offrez la plomberie.
3. **Mettez le code sur GitHub** (dépôt **privé**) : `git add -A`, `git commit`, puis `git push`. Vérifiez sur GitHub que `.env.local` n'y est **pas** (il est ignoré par `.gitignore`).

---

## 1. Supabase — projet de production

1. Sur [supabase.com](https://supabase.com) → **New project** : nom `coup-de-main-prod`, région **Canada (Central)**, mot de passe de base de données fort (gardez-le dans un gestionnaire de mots de passe).
2. Dans **Project Settings → API**, notez : `Project URL`, la clé `anon` (publique) et la clé `service_role` (secrète).
3. Dans le terminal, à la racine du projet, liez la CLI au projet de **production** puis poussez les migrations et le seed :

   ```powershell
   npx supabase link --project-ref <REF_DU_PROJET_PROD>
   pnpm db:push
   ```

   `pnpm db:push` crée toutes les tables, fonctions, règles RLS, buckets privés, et insère les services et horaires de départ.

4. **Reliez tout de suite la CLI au projet de dev** pour ne jamais modifier la production par erreur :

   ```powershell
   npx supabase link --project-ref prawffefbkuatjquqyms
   ```

   > ⚠️ Ne lancez **jamais** `pnpm db:reset` quand la CLI est liée à la production : cette commande efface toute la base.

---

## 2. Supabase — authentification

Dans le projet de **production** :

1. **Authentication → URL Configuration**
   - Site URL : `https://coupdemainmauricie.ca`
   - Redirect URLs : ajoutez `https://coupdemainmauricie.ca/auth/confirm**`
2. **Authentication → Emails → SMTP Settings** → activez **Custom SMTP** (obligatoire : le serveur de Supabase n'envoie que quelques courriels par heure) :
   - Host `smtp.resend.com`, Port `465`, Username `resend`, Password = votre clé API Resend (étape 4)
   - Sender email : `reservations@coupdemainmauricie.ca`, Sender name : `Coup de Main Mauricie`
3. **Authentication → Emails → Templates** : pour chaque gabarit, collez le contenu du fichier indiqué et l'objet :

   | Gabarit Supabase     | Objet                            | Fichier                                |
   | -------------------- | -------------------------------- | -------------------------------------- |
   | Confirm signup       | Confirmez votre adresse courriel | `supabase/templates/confirmation.html` |
   | Magic Link           | Votre lien de connexion          | `supabase/templates/magic-link.html`   |
   | Reset Password       | Réinitialiser votre mot de passe | `supabase/templates/recovery.html`     |
   | Change Email Address | Confirmez votre nouvelle adresse | `supabase/templates/email-change.html` |

4. **Authentication → Providers → Email** : laissez **Confirm email** activé.

---

## 3. Resend — envoi des courriels

1. Sur [resend.com](https://resend.com) → **Domains → Add domain** : `coupdemainmauricie.ca`.
2. Ajoutez chez votre registraire de domaine les enregistrements DNS affichés (**SPF**, **DKIM**, et le MX d'envoi), puis cliquez **Verify** jusqu'à obtenir « Verified ».
3. **API Keys → Create** (permission _Sending access_, domaine `coupdemainmauricie.ca`) : notez la clé `re_…`. Elle sert à Vercel (étape 5) et au SMTP Supabase (étape 2).

---

## 4. Stripe — mode production

1. Dans le tableau de bord Stripe, **activez votre compte** : informations sur l'entreprise, identité, et **compte bancaire de versement** (c'est là que l'argent arrive).
2. Désactivez le mode test (bouton en haut). Dans **Développeurs → Clés API**, notez `pk_live_…` et `sk_live_…`.
3. **Développeurs → Webhooks → Ajouter un endpoint** :
   - URL : `https://coupdemainmauricie.ca/api/stripe/webhook`
   - Événements : `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`, `refund.updated`, `refund.failed`
   - Copiez le **secret de signature** `whsec_…`.
4. **Paramètres → Image de marque** (facultatif) : logo et couleur `#1E40AF` pour la page de paiement.
5. **Paramètres → Moyens de paiement** : vérifiez ceux que vous acceptez. Le site gère les paiements différés (Klarna, Affirm…), mais vous pouvez n'accepter que les cartes.
6. _Customer Portal_ : **inutile**. Le client paie le prix fixe en entier, aucune carte n'est enregistrée.

---

## 5. Vercel — hébergement

1. Sur [vercel.com](https://vercel.com) → **Add New → Project** → importez le dépôt GitHub. Framework : Next.js (détecté). Ne déployez pas encore.
2. **Settings → Environment Variables**. Ajoutez chaque variable **pour l'environnement « Production » seulement** :

   | Variable                             | Valeur                                                       |
   | ------------------------------------ | ------------------------------------------------------------ |
   | `NEXT_PUBLIC_SITE_URL`               | `https://coupdemainmauricie.ca`                              |
   | `NEXT_PUBLIC_SUPABASE_URL`           | Project URL de **production** (étape 1)                      |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY`      | clé `anon` de production                                     |
   | `SUPABASE_SERVICE_ROLE_KEY`          | clé `service_role` de production                             |
   | `STRIPE_SECRET_KEY`                  | `sk_live_…`                                                  |
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_live_…`                                                  |
   | `STRIPE_WEBHOOK_SECRET`              | `whsec_…` de l'endpoint de production (étape 4)              |
   | `RESEND_API_KEY`                     | `re_…` (étape 3)                                             |
   | `EMAIL_FROM`                         | `Coup de Main Mauricie <reservations@coupdemainmauricie.ca>` |
   | `ADMIN_NOTIFICATION_EMAIL`           | l'adresse où vous voulez recevoir les nouvelles demandes     |
   | `CRON_SECRET`                        | une **nouvelle** valeur aléatoire (voir ci-dessous)          |
   | `BOOKING_LINK_SECRET`                | une **nouvelle** valeur aléatoire (voir ci-dessous)          |

   Pour générer une valeur aléatoire : `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. N'utilisez pas celles de `.env.local`.

   > Pour l'environnement **Preview** (déploiements de test), utilisez les valeurs de `.env.local` (Supabase de dev, clés Stripe **test**), ou ne créez pas de Preview. Ne mettez **jamais** les clés `live` en Preview.

3. **Deployments → Deploy**. Le déploiement échoue si une variable manque ou est invalide : le message indique laquelle.

---

## 6. Nom de domaine

1. Vercel → **Settings → Domains** → ajoutez `coupdemainmauricie.ca` et `www.coupdemainmauricie.ca` (redirection de `www` vers le domaine principal).
2. Chez votre registraire, créez les enregistrements DNS indiqués par Vercel (A `76.76.21.21` pour la racine, CNAME pour `www`, ou ceux affichés).
3. Attendez « Valid Configuration » et le certificat HTTPS (automatique).

---

## 7. Tâches automatiques (expiration et rappels)

Une fois le site accessible sur `https://coupdemainmauricie.ca` :

1. Ouvrez `supabase/production/cron.sql`, remplacez `<DOMAINE>` par `coupdemainmauricie.ca` et `<CRON_SECRET>` par la valeur mise dans Vercel.
2. Collez le tout dans Supabase **production → SQL Editor** → **Run**. **Ne sauvegardez pas** la version remplie dans le dépôt.
3. Vérifiez : `select jobname, schedule, active from cron.job;` doit lister `expire-bookings` (toutes les 15 min) et `send-reminders` (tous les jours).

---

## 8. Votre compte administrateur

1. Sur le site en ligne, créez votre compte sur `/inscription` et confirmez votre courriel (cela teste aussi le SMTP et les gabarits).
2. Dans PowerShell, à la racine du projet, avec les clés de **production** :

   ```powershell
   $env:NEXT_PUBLIC_SUPABASE_URL = "https://<REF_PROD>.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY = "<clé service_role de production>"
   pnpm make-admin votre@courriel.ca
   Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY, Env:NEXT_PUBLIC_SUPABASE_URL
   ```

3. Dans `/admin/parametres` : nom de l'entreprise, nom et courriel du responsable de la protection des renseignements personnels, numéros TPS/TVQ (et activation des taxes si vous êtes inscrit), RBQ et plomberie si applicable.
4. Dans `/admin/disponibilites` : vérifiez vos heures d'ouverture et ajoutez vos jours de fermeture.

---

## 9. Vraie réservation de test à 1 $

1. Dans `/admin/services`, modifiez **temporairement** un service (par exemple Nettoyage) : taux horaire `1`, minimum `1` h, frais d'annulation `0`. Notez les valeurs d'origine avant.
2. Réservez ce service sur le site et payez **1 $ avec votre vraie carte**.
3. Vérifiez :
   - la page « Demande reçue » ;
   - le courriel « Paiement reçu » avec la facture PDF jointe, et le courriel « Nouvelle demande » ;
   - la réservation dans `/admin` et le paiement dans Stripe (mode production) ;
   - l'événement webhook en `200` dans Stripe → Développeurs → Webhooks.
4. Dans `/admin`, **refusez** la réservation : le remboursement de 1 $ apparaît dans Stripe et vous recevez le courriel de refus.
5. **Remettez le service à ses valeurs d'origine.**
6. Le lendemain matin, vérifiez dans Supabase que `send-reminders` a tourné (`select * from cron.job_run_details order by start_time desc limit 5;`).

---

## 10. Après la mise en ligne

- Lancez [PageSpeed Insights](https://pagespeed.web.dev/) sur l'accueil, `/tarifs` et `/reserver` (mobile) pour mesurer la performance réelle.
- Inscrivez le site à [Google Search Console](https://search.google.com/search-console) et soumettez `https://coupdemainmauricie.ca/sitemap.xml`.
- Créez ou mettez à jour votre fiche **Google Business Profile** avec l'adresse du site.
