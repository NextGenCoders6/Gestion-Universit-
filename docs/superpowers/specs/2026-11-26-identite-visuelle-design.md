# Identité visuelle de l'ERP UCCB — Document de conception

Date : 2026-11-26
Statut : validé par l'utilisateur le 2026-11-26 (logo conservé tel quel)

## 1. Intention

L'utilisateur veut une identité visuelle « plus propre et plus professionnelle ».
L'état actuel n'est pas une absence d'identité mais une identité éclatée :

- **Application** (`src/index.css`) : thème « institutionnel premium », vert UCCB en
  primaire, toile gris chaud, barre latérale vert profond, Inter.
- **Page de connexion** (`features/auth/LoginPage.jsx`, `Formulaire.jsx`) : identité à
  part, serif Fraunces chargée depuis Google Fonts, bande tricolore vert/jaune/rouge,
  couleurs `uccb.*` codées en dur hors des jetons.
- **Logo** (`assets/login/logo-uccb.svg`, 43 Ko) : vectorisation d'une image, couleurs
  fluo (`#27E305`, `#FCFC09`, `#F50505`…) qui ne correspondent pas au vert du thème ;
  le texte inclus devient illisible sous 48 px, or il est affiché en 32–36 px dans la
  barre latérale et le launchpad.
- **Favicon** : éclair violet par défaut de Vite.
- **Couleurs des modules** (`app/modules.js`) : teintes choisies une à une, sans lien
  avec la palette UCCB ni entre elles (saturations et clartés disparates).
- **Couleurs en dur** : `Pastille.jsx` (palettes Tailwind `emerald`, `red`, `amber`…),
  palette des graphiques (`modules/edt/lib/constantes.js`), et une dizaine de fichiers
  de modules (finance, logistique, scolarité, edt).

« Propre et professionnel » se lit donc comme : **une seule identité, appliquée partout,
à partir d'une seule source**, qui reste reconnaissable comme UCCB.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Une palette de marque unique (vert, or, rouge UCCB + neutres), déclarée une fois en
  jetons CSS, utilisée par l'application **et** la page de connexion.
- Le logo officiel inchangé, plus ses déclinaisons manquantes : pictogramme sans
  texte, favicon.
- Une seule famille typographique (Inter) et une échelle de titres fixe.
- Des couleurs de modules, de statuts et de graphiques tirées d'un même système.
- Une courte charte écrite dans le dépôt pour que les futurs écrans la respectent.

**Non-objectifs**
- Modifier le logo de l'université : ni ses couleurs ni ses tracés ; on le décline seulement.
- Revoir la mise en page des écrans, la navigation ou les composants (déjà traité par
  l'audit UI/UX du 2026-11-25).
- Documents imprimés générés par le backend (bulletins, reçus, PDF) : chantier séparé,
  qui pourra réutiliser la charte.

**Anti-objectifs** (échec même si « ça marche »)
- Une app propre mais générique, où rien ne rappelle l'UCCB.
- Une page de connexion qui semble appartenir à un autre produit que l'application.
- Un contraste qui repasse sous WCAG AA (les tests de `src/lib/contraste.test.js`
  doivent rester verts et couvrir les nouveaux jetons).
- Une couleur codée en dur hors jetons dans un nouvel écran.

## 3. Contraintes

- Stack inchangée : Tailwind 3, jetons HSL dans `index.css`, shadcn/Radix.
- Mode sombre (`.dark`) à décliner pour chaque nouveau jeton.
- Inter est déjà hébergée localement (`@fontsource-variable/inter`) ; aucune police
  ne doit plus venir d'un CDN.
- Pas de nouvelle dépendance.

## 4. Approches envisagées

- **A. Harmoniser l'existant autour de jetons de marque** (retenue — choix de
  conception, l'utilisateur ayant demandé un résultat plutôt qu'une méthode). On garde
  le vert UCCB, Inter et la structure actuelle ; on
  crée les déclinaisons manquantes du logo, on fait passer login, modules, statuts et
  graphiques par les jetons. Effort modéré, aucun écran à repenser, l'app gagne en
  cohérence sans perdre ce qui fonctionne.
- **B. Refonte complète** (nouvelle palette, nouvelle typo, nouveau logo). Le logo
  appartient à l'université ; une refonte casserait aussi le travail de contraste et
  d'accessibilité déjà fait. Écartée.
- **C. Nettoyage minimal** (favicon et couleur du logo seulement). Laisse la page de
  connexion, les modules et les statuts dans des systèmes différents : ne répond pas
  à « propre ». Écartée.

## 5. Conception

### 5.1 Palette de marque

Trois couleurs tirées du logo et du drapeau, assagies pour l'écran :

| Jeton | Rôle | Valeur proposée |
|---|---|---|
| `--uccb-vert` | primaire, actions, liens, focus | `147.6 83.4% 26.1%` (`#0B7A3E`, inchangé) |
| `--uccb-or` | accent rare : indicateur actif, filets, sur fond sombre | `46 100% 48%` (`#F5C400`) |
| `--uccb-or-texte` | or lisible sur blanc (≥ 4,5:1) | `42 85% 28%` (5,7:1) |
| `--uccb-rouge` | signature (bande tricolore) et base de `--destructive` | `350 85% 42%` (`#C8102E`) |

- `--primary`, `--ring` et `--accent` dérivent de `--uccb-vert` ; `--destructive` de
  `--uccb-rouge` (le rouge garde un seul sens : danger / erreur).
- Les neutres chauds actuels (`--canvas`, `--border`, `--muted`…) sont conservés.
- Les couleurs `uccb.*` de `tailwind.config.js` sont rebranchées sur ces jetons
  (`hsl(var(--uccb-vert))`…) au lieu de valeurs hexadécimales.

### 5.2 Logo

**Décision de l'utilisateur (2026-11-26) : le logo officiel reste tel quel**, couleurs
et tracés compris. Le fichier `logo-uccb.svg` n'est pas modifié. L'écart entre ses
couleurs vives et la palette d'écran est assumé : le logo est l'emblème de
l'université, la palette sert l'interface.

Fichiers dans `src/assets/marque/` (le dossier `assets/login/` ne garde que les photos) :

- `logo-uccb.svg` : le logo actuel, déplacé sans changement. Usage : page de
  connexion, documents.
- `pictogramme-uccb.svg` : arcs + personnage **sans le texte**, extrait du logo avec
  ses couleurs d'origine, sans redessin. Usage : barre latérale, en-tête du launchpad,
  toute taille sous 48 px, où le texte du logo est illisible.
- Favicon : `public/favicon.svg` (pictogramme) + `apple-touch-icon.png` (180 px, fond
  blanc) ; `index.html` mis à jour. Pas de PNG 32 / 512 : les navigateurs visés lisent
  le SVG et l'app n'a pas de manifeste PWA (choix du réalisateur).

### 5.3 Signature

La bande tricolore vert / or / rouge devient **le** motif de marque, utilisé avec
retenue : en haut de la page de connexion (existant) et en filet de 3 px en haut de
la barre latérale et de l'en-tête du launchpad. Nulle part ailleurs.

À côté du pictogramme, le nom s'écrit en Inter : « UCCB » en gras, « ERP » ou le nom
du module en poids normal, couleur `muted-foreground`.

### 5.4 Typographie

- Inter seule. Fraunces est retirée (`index.html` et `LoginPage.jsx`), ainsi que les
  `preconnect` vers Google Fonts.
- Échelle fixée en classes utilitaires (`@layer components`) :
  `titre-page` (24 px / 600), `titre-section` (18 px / 600), `titre-carte` (15 px / 600),
  texte 14 px, légende 12 px. Les en-têtes existants (`PageHeader`) les adoptent.
- Le grand chiffre de la page de connexion passe en Inter 700 serré
  (`tracking-tight`, chiffres tabulaires).

### 5.5 Couleurs des modules

Même famille pour toutes : saturation 55–70 %, clarté 30–48 % (l'ambre de la Finance
ne tient le 4,5:1 sous du blanc qu'à 32 %), teintes réparties sur le cercle et
éloignées du vert primaire. Paramètres garde son gris bleuté neutre, hors plage. Les tests existants (blanc ≥ 4,5:1 dessus,
écart de teinte minimal) restent la garde ; on y ajoute une vérification de la plage
saturation / clarté.

### 5.6 Statuts et graphiques

- `Pastille.jsx` : les tons `vert`, `rouge`, `ambre`, `bleu` s'appuient sur
  `--success`, `--destructive`, `--warning`, `--info` (fond = teinte à 10 %, texte =
  jeton, liseré = jeton à 20 %). `violet` et `gris` deviennent des jetons
  `--pastille-*` déclarés dans `index.css`.
- Graphiques : palette catégorielle déclarée une fois (`--graphique-1` à `-7`),
  au moins 3:1 sur la carte claire et sur la carte sombre, lue par `Graphiques.jsx`
  au lieu du tableau `hsl(...)` en dur. La première couleur est le vert UCCB.
- Couleurs des séances de l'EDT (`modules/edt/lib/constantes.js`, `SeanceCard.jsx`) :
  CM, TD, TP et statuts passent sur les mêmes tons que les pastilles.
- Les palettes Tailwind brutes (`amber-700`, `red-50`…) restantes dans `modules/*`,
  `app/lanceur/TuileModule.jsx` et `components/ui/toast.jsx` passent par ces jetons.

### 5.7 Page de connexion

Elle garde sa composition (photos du campus, carrousel, bande tricolore) mais
n'utilise plus que les jetons : `Formulaire.jsx` sur les composants `Input` / `Button`
ou à défaut sur `--primary`, `--destructive`, `--input` ; Inter partout.

### 5.8 Charte écrite

`docs/identite-visuelle.md` : palette (valeurs + usages), logo et ses zones de
protection / tailles minimales, signature tricolore, échelle typographique,
règle « pas de couleur hors jetons ». Une page, pas plus.

## 6. Ce qui reste au réalisateur

- Valeurs exactes de `--uccb-or-texte`, des sept couleurs de graphiques et des
  couleurs de modules, dans les plages ci-dessus, validées par les tests de contraste.
- Méthode d'extraction du pictogramme (retrait des sous-tracés du texte), tant que
  arcs et personnage restent identiques à l'original.
- Ordre des commits ; une vérification visuelle (clair, sombre, mobile) des écrans
  touchés à la fin.

## 7. Décisions de l'utilisateur

- Logo officiel conservé tel quel (5.2).
- Conception validée pour le reste, retrait de Fraunces compris (5.4).
