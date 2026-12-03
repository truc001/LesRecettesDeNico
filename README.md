# Les recettes de Nico

Carnet de recettes construit avec Next.js et prêt à être déployé sur Vercel.

## Développement

```bash
npm install
npm run dev
```

## Vérifications

```bash
npm run lint
npm run typecheck
npm test                # tests unitaires, et accès à la base contre un Postgres en mémoire
```

`npm test` exécute le vrai code de `lib/` et le script de migration contre PGlite, un Postgres en mémoire chargé avec `db/schema.sql` : création, modification, suppression, contraintes du schéma, limite des propositions et modération. Aucune base réelle n’est touchée. Les mêmes commandes tournent dans GitHub Actions (`.github/workflows/ci.yml`).

Pour faire tourner le site en local, définissez `DATABASE_URL` avec la chaîne de connexion d’une branche Neon de développement, jamais celle de production.

## Pages

- `/` : le carnet, rendu côté serveur avec les recettes déjà dans le HTML. Sans filtre, il présente six recettes par moment (petit-déjeuner, midi, soir, enfants, desserts…) ; les filtres sont dans l’adresse (`/?moment=desserts&temps=30&q=citron`), si bien que le bouton retour les restaure et qu’une vue filtrée se partage par un lien. Les moments et le filtre de temps sont définis dans `lib/recipe-browse.ts`.
- `/recettes/<id>` : une page par recette, avec ses métadonnées de partage (Open Graph) et ses données structurées `Recipe` (durée totale, date de publication, fil d’Ariane).
- `/categories/<moment>` : une page par moment, qui liste toutes ses recettes. Son titre et son texte de présentation sont dans `app/categories/[id]/page.tsx` ; le pied de page y renvoie depuis tout le site.
- `/sitemap.xml` et `/robots.txt` sont générés automatiquement. L’adresse publique vient de `NEXT_PUBLIC_SITE_URL`, ou à défaut du domaine de production Vercel.

## Favoris et liste de courses

Les favoris sont conservés dans le navigateur du visiteur. Dès qu’une recette est en favori, le bouton « Liste de courses » réunit les ingrédients des recettes favorites en additionnant les quantités d’un même ingrédient (100 g + 150 g + 50 g de farine deviennent 300 g de farine). On coche ce qu’on a déjà, et « Copier la liste » copie ce qui reste à acheter.

Les ingrédients étant du texte libre, l’addition repose sur leur lecture (`lib/shopping-list.ts`) : une quantité, une unité éventuelle, puis le nom. Les unités d’une même famille sont converties (g et kg, cl et l, cuillères à café et à soupe) ; les autres restent côte à côte (« 250 g + 3 pots de farine »). Les lignes sans quantité (« Sel, poivre ») sont listées à part.

## Sur téléphone

En dessous de 760 px de large, le site change de forme plutôt que de se tasser : navigation dans une barre en bas de l’écran, un carrousel par moment sur l’accueil, résultats en lignes compactes, filtres dans un volet, recette en deux onglets, liste de courses en plein écran. Le bouton « Cuisiner pas à pas » ouvre le mode cuisine (`components/cooking-mode.tsx`) : une étape par écran, les ingrédients de l’étape, un minuteur quand elle demande d’attendre, et l’écran maintenu allumé là où le navigateur le permet.

Le site s’installe sur l’écran d’accueil (`app/manifest.ts`). Le service worker `public/sw.js` garde lisibles sans réseau les pages déjà visitées et les recettes mises en favori ; en ligne, le réseau passe toujours en premier, donc rien d’affiché n’est périmé.

## Photos des recettes

Chaque recette peut avoir une photo `public/photos/<identifiant>.jpg` (900 × 600, paysage). Une recette sans photo affiche son émoji. Après avoir ajouté, remplacé ou retiré une photo, lancez `npm run photos` : la commande crée la copie allégée servie aux téléphones (`public/photos/sm/`, 480 px) et met à jour la liste `lib/recipe-photos.ts`. Commitez le tout.

## Base de données

Les recettes sont stockées dans **Neon** (Postgres), projet `les-recettes-de-nico` à Francfort (`aws-eu-central-1`). Sa chaîne de connexion est la variable `DATABASE_URL`. Le schéma est dans `db/schema.sql` : tables `recipes`, `recipe_submissions` et `submission_limits`. Le site y accède par le pilote HTTP `@neondatabase/serverless` (`lib/db.ts`), avec des requêtes paramétrées.

Les lectures passent par un cache serveur de 60 secondes, partagé par les pages et l’API, et invalidé après chaque écriture. La recherche et les favoris ne produisent pas de lectures supplémentaires.

Le serveur valide chaque texte (`lib/recipe-input.ts`) et le schéma applique les mêmes bornes par des contraintes : longueurs maximales, pas de balises, de caractères de contrôle invisibles ni de protocole exécutable. Elles valent donc aussi pour une écriture directe en SQL.

Les propositions de la communauté sont limitées à **5 par compte Google et par 24 heures**. Le compteur `submission_limits` et la proposition sont écrits dans une seule instruction SQL, qui verrouille le compteur : deux envois simultanés ne peuvent pas dépasser la limite, et une proposition n’est jamais enregistrée sans être comptée. Une proposition validée devient une recette et une proposition refusée est supprimée ; dans les deux cas elle quitte `recipe_submissions`.

Après toute modification de `db/schema.sql`, appliquez-la avec `DATABASE_URL='postgresql://…' npm run db:schema` : le schéma est idempotent.

Les neuf recettes Notion d’origine gardent leurs identifiants. Le fichier `lib/notion-recipes.ts` est conservé comme archive d’import, sans servir de données de secours.

### Historique

Jusqu’en novembre 2026, les recettes étaient dans Cloud Firestore (projet Firebase `lesrecettesdenico-51466`), puis copiées dans Neon. Depuis décembre 2026, le site n’utilise plus du tout Firebase : ni base, ni connexion, ni mesure d’audience.

## Administration avec Google

La lecture du carnet est publique. La connexion Google est gérée par le serveur, sans Firebase ni script Google dans la page : `/api/auth/google` envoie le visiteur chez Google (flux OAuth « code » avec PKCE et `state`), `/api/auth/callback` échange le code, vérifie le jeton d’identité de Google (adresse vérifiée obligatoire), puis pose un cookie de session signé (`AUTH_SECRET`), `httpOnly`, valable 30 jours. Les écritures et la modération ne sont autorisées qu’au compte administrateur, et seulement depuis le site lui-même (contrôle de l’en-tête `Origin`).

L’administrateur est défini à un seul endroit : `ADMIN_EMAIL` dans `lib/admin.ts`. Pour le changer, modifiez cette adresse et redéployez le site. L’ancienne variable `ADMIN_EMAILS` n’est plus lue et peut être retirée de Vercel.

Depuis le site, l’administrateur peut ajouter, modifier et supprimer une recette, cocher « Le choix de Nico » et valider ou refuser les propositions. Chaque recette peut porter une étiquette libre (par exemple `deNico`), affichée sur sa carte et proposée comme filtre dans le carnet.

1. Dans la console Google Cloud (projet `mesappsios`), **API et services → Identifiants → Créer des identifiants → ID client OAuth**, type « Application Web ».
2. **URI de redirection autorisés** : `https://<domaine du site>/api/auth/callback` et `http://localhost:3000/api/auth/callback`. Les déploiements Preview de Vercel ont des adresses changeantes : la connexion n’y fonctionne pas, sauf à ajouter leur adresse.
3. L’écran de consentement OAuth doit être « En production » (les champs d’application `openid email profile` ne demandent pas de validation par Google).
4. Dans Vercel, ajoutez les variables ci-dessous pour Production, Preview et Development.

```bash
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
# Clé de signature des cookies de session, 32 caractères minimum : openssl rand -base64 48
AUTH_SECRET=
# Chaîne de connexion Neon.
DATABASE_URL=
# Facultatif : adresse publique du site, si elle diffère du domaine de production Vercel.
NEXT_PUBLIC_SITE_URL=
```

La mesure d’audience passe par Vercel Analytics, sans cookie : aucun bandeau de consentement n’est nécessaire.

## Sécurité

Chaque page reçoit une `Content-Security-Policy` avec un nonce propre à la requête (`proxy.ts`) : seuls les scripts du site, et ceux qu’ils chargent eux-mêmes (Vercel Analytics), peuvent s’exécuter. Aucun script tiers n’est autorisé. Les autres en-têtes de sécurité sont dans `next.config.ts`.

## Déploiement

Connectez le dépôt GitHub à Vercel. La configuration utilise automatiquement Next.js et la commande `npm run build`.
