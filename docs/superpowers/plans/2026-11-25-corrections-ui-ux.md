# Corrections UI/UX du frontend — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** corriger les défauts relevés par l'audit UI/UX (perte de saisie, formulaires, navigation, contraste, mobile, cohérence), sans changer les chartes déjà décidées.

**Architecture :** les corrections passent d'abord par les briques partagées (`FormModal`, `Champ`, `DataTable`, `ModuleShell`, variables de `index.css`), puis par les quelques écrans qui en sortent. Deux nouveaux modules utilitaires : `src/lib/texte.js` (pluriels, pourcentages) et `src/hooks/useGardeModifications.js` (modifications non enregistrées). Chaque tâche se livre et se teste seule.

**Tech Stack :** React 18, React Router 6.26 (`createBrowserRouter`), TanStack Query 5, react-hook-form, Tailwind 3.4 + composants shadcn, FullCalendar 6, Vitest 4 + Testing Library ; Django 5.2 pour une seule ligne côté serveur (Task 1).

**Spec :** `docs/superpowers/specs/2026-11-25-audit-ui-ux.md` (identifiants A1…H2 repris dans chaque tâche).

## Global Constraints

- Tout le texte de l'interface reste en français. Plus aucun « (s) » : pluriel accordé selon le nombre.
- Nombres affichés avec `toLocaleString('fr-FR')` : « 26,9 % » (virgule, espace avant `%`).
- Ne pas toucher : forme et toile du launchpad (spec launchpad), charte visuelle de la connexion (tricolore, Fraunces, photos), mode sombre.
- Contrastes : texte ≥ 4,5:1, icône et contour de contrôle ≥ 3:1, mesurés sur blanc **et** sur la teinte à 10 % utilisée par `Indicateur`.
- Cible tactile ≥ 40×40 px sous 768 px.
- Aucune nouvelle dépendance npm, sauf `@fontsource-variable/inter` (Task 11). Retirer `@fontsource-variable/geist`.
- Les composants `src/components/ui/*` (shadcn) ne sont modifiés qu'aux lignes citées.

**Tests :** depuis `erp/frontend` : `npx vitest run <fichier>` ; tout : `npx vitest run`.
Backend (Task 1) depuis `erp/backend`, `.env` en `DB_ENGINE=sqlite` : `.venv/Scripts/python manage.py test finance.tests.test_lanceur`.
`useBlocker` exige un routeur de données : les tests qui montent `useGardeModifications` utilisent `createMemoryRouter` + `RouterProvider`, pas `MemoryRouter`.

## Review Focus

1. Saisie des notes : brouillon non enregistré puis clic sur un lien de la barre latérale → confirmation ; « Rester » garde le brouillon intact.
2. `FormModal` validé par Entrée alors qu'une requête est déjà en cours (`isPending`) → aucun second envoi.
3. Recherche en direct : frappe rapide « BAK » → une seule requête, avec `q=BAK`, et retour à la page 1.
4. Écran de 375 px : une liste vide garde son message d'état vide dans la vue en cartes.
5. Menu mobile ouvert puis lien cliqué → le menu se ferme et la page change.

Tests : 1 en Task 4, 2 en Task 2, 3 en Task 9, 4 en Task 7, 5 en Task 5.

---

### Task 1 : Textes, pluriels et pourcentages (F1, F3, F4, F6, F7, F8)

**Files :**
- Create : `erp/frontend/src/lib/texte.js`, `erp/frontend/src/lib/texte.test.js`
- Modify : `modules/finance/pages/{Frais,Paie,TableauDeBord}.jsx`, `modules/rh/components/ListeFiches.jsx`, `modules/rh/pages/TableauDeBord.jsx`, `modules/scolarite/pages/{Deliberation,Etudiants,Promotion,SaisieNotes}.jsx`, `modules/parametres/pages/Utilisateurs.jsx:107`, `modules/logistique/pages/Bus.jsx`
- Modify : `erp/backend/finance/lanceur.py:26,28`, `erp/backend/finance/tests/test_lanceur.py:27`

**Interfaces :**
- Produces : `pluriel(n: number, singulier: string, pluriel?: string) -> string` (renvoie `"<n formaté fr-FR> <mot>"`) ; `pourcentage(v: number, decimales = 1) -> string`.

- [ ] **Step 1 : tests de `texte.js`**

```js
expect(pluriel(0, 'dossier')).toBe('0 dossier');
expect(pluriel(1, 'dossier')).toBe('1 dossier');
expect(pluriel(24, 'dossier')).toBe('24 dossiers');
expect(pluriel(2, 'trop-perçu', 'trop-perçus')).toBe('2 trop-perçus');
expect(pluriel(1500, 'étudiant')).toBe('1 500 étudiants');   // espace fine insécable fr-FR : comparer après .replace(/\s/g, ' ')
expect(pourcentage(26.9)).toBe('26,9 %');
expect(pourcentage(100)).toBe('100 %');
```

- [ ] **Step 2 :** `npx vitest run src/lib/texte.test.js` → FAIL (module absent).
- [ ] **Step 3 : écrire `texte.js`** (0 et 1 au singulier, règle française).
- [ ] **Step 4 :** relancer → PASS.
- [ ] **Step 5 : remplacer les 13 « (s) »** relevés par `grep -rn "(s)" src --include=*.jsx | grep -v "=> \|(s) =>"`. Les participes s'accordent avec le nom : `` `${pluriel(n, 'note')} ${n > 1 ? 'enregistrées' : 'enregistrée'}` ``.
- [ ] **Step 6 : tableau de bord Finance**
  - centre de l'anneau : `pourcentage(d.taux_recouvrement)`.
  - Retirer de `alertes` la ligne `dossiers_en_retard` : l'indicateur « Mensualités en retard » renvoie déjà vers `../frais?retard=true`.
- [ ] **Step 7 : textes**
  - `Utilisateurs.jsx:107` : description `"Un niveau d’accès par module : lecture, saisie ou responsable."`.
  - `Bus.jsx` : bouton « Statut » → libellé « Changer le statut », `aria-label="Changer le statut du <nom du bus>"`.
- [ ] **Step 8 : libellé de la tuile Finance** : dans `finance/lanceur.py`, `libelle='frais encaissés'` aux deux lignes ; mettre à jour l'assertion de `test_lanceur.py:27`. Lancer `manage.py test finance.tests.test_lanceur` → PASS.
- [ ] **Step 9 :** `npx vitest run` → tout PASS (adapter les textes attendus des tests existants qui contenaient « (s) »).
- [ ] **Step 10 : commit** `fix(frontend): pluriels accordés, pourcentages fr-FR, textes d'interface`

---

### Task 2 : Formulaires partagés (B1, B2, B3, B4, B5)

**Files :**
- Modify : `src/components/shared/FormModal.jsx`, `src/components/shared/Champ.jsx`
- Create : `src/components/shared/FormModal.test.jsx`, `src/components/shared/Champ.test.jsx`

**Interfaces :**
- Produces : `FormModal` garde ses props (`open, onClose, title, description, children, onConfirm, confirmLabel, isPending, isDestructive`). Libellé d'attente unique : `LIBELLE_ATTENTE = 'Enregistrement…'`, exporté.
- `Champ` garde ses props ; l'id d'aide/erreur vaut `${id}-message`.

- [ ] **Step 1 : tests `FormModal.test.jsx`**
  - `valide par Entrée` : un `<input>` en enfant, `userEvent.type(input, 'x{Enter}')` → `onConfirm` appelé 1 fois.
  - `n'envoie pas deux fois en cours d'envoi` : `isPending` → Entrée → `onConfirm` non appelé ; le bouton affiche `Enregistrement…`.
  - `boutons espacés` : le pied de la modale n'a pas la classe `sm:gap-0`.
- [ ] **Step 2 : tests `Champ.test.jsx`** (avec `useForm` dans un petit composant hôte)
  - `requis` → `getByLabelText('Nom')` a `aria-required="true"`.
  - `erreur="Ce champ est obligatoire."` → le champ a `aria-invalid="true"` et `toHaveAccessibleDescription('Ce champ est obligatoire.')`.
  - `aide="…"` sans erreur → description accessible = texte d'aide.
- [ ] **Step 3 :** `npx vitest run src/components/shared` → FAIL.
- [ ] **Step 4 : `FormModal`**
  - Envelopper en-tête, corps et pied dans `<form onSubmit>` : le handler fait `preventDefault` et appelle `onConfirm` seulement si `!isPending`.
  - Bouton de validation en `type="submit"`, Annuler reste `type="button"`.
  - Supprimer `sm:gap-0`. Remplacer « Veuillez patienter » par `LIBELLE_ATTENTE`.
  - Formulaires imbriqués : vérifier qu'aucun appelant ne passe déjà un `<form>` en enfant (`grep -rn "<FormModal" -A12 src | grep "<form"`). S'il y en a, retirer leur `<form>` et garder leurs champs.
- [ ] **Step 5 : `Champ`**
  - Passer `aria-required`, `aria-invalid={erreur ? 'true' : undefined}` et `aria-describedby` (si aide ou erreur) au contrôle, quel que soit son type.
  - Le `<p>` d'aide ou d'erreur porte `id={`${id}-message`}`.
- [ ] **Step 6 :** relancer → PASS ; `npx vitest run` → tout PASS.
- [ ] **Step 7 : commit** `fix(frontend): formulaires validés par Entrée, champs requis et erreurs annoncés`

---

### Task 3 : Page de connexion (B1, G1, G2, G3)

**Files :**
- Modify : `src/features/auth/LoginPage.jsx`
- Create : `src/features/auth/LoginPage.test.jsx` (mocker `./useLogin`)

- [ ] **Step 1 : tests**
  - `Entrée envoie le formulaire` : identifiant + mot de passe saisis, `{Enter}` dans le mot de passe → `mutate` appelé avec `{ username, password }`.
  - `l'identifiant vient avant le carrousel` : `userEvent.tab()` depuis `document.body` → focus sur le champ Identifiant (retirer `autoFocus` du test seulement si nécessaire pour mesurer l'ordre).
  - `afficher le mot de passe au clavier` : le bouton « Afficher le mot de passe » est atteignable par `tab` et bascule le champ en `type="text"`.
  - `erreur lisible` : en cas d'erreur, l'alerte (`role="alert"`) a la classe `text-sm`.
- [ ] **Step 2 :** `npx vitest run src/features/auth/LoginPage.test.jsx` → FAIL.
- [ ] **Step 3 : implémenter**
  - Remplacer le `<div onKeyDown>` par `<form noValidate onSubmit={handleSubmit(onSubmit)}>`, bouton « Se connecter » en `type="submit"`, supprimer `handleKeyDown`.
  - Dans le JSX, rendre `<section aria-label="Connexion">` **avant** `<CampusCarousel />`, et ajouter `lg:order-first` à la section du carrousel : l'ordre visuel ne change pas, l'ordre de tabulation commence par le formulaire.
  - Retirer `tabIndex={-1}` du bouton Afficher.
  - Alerte d'erreur en `text-sm`.
  - Bouton en attente : « Connexion… » avec le caractère `…` (`LIBELLE_ATTENTE` de la Task 2 reste réservé aux enregistrements).
- [ ] **Step 4 :** relancer → PASS.
- [ ] **Step 5 : commit** `fix(auth): connexion par Entrée, ordre de tabulation, bouton Afficher au clavier`

---

### Task 4 : Modifications non enregistrées et saisie des notes (A1, A2, A3, A4)

**Files :**
- Create : `src/hooks/useGardeModifications.js`, `src/hooks/useGardeModifications.test.jsx`
- Modify : `src/modules/scolarite/pages/SaisieNotes.jsx`, `src/modules/scolarite/lib/format.js`
- Test : `src/modules/scolarite/pages/SaisieNotes.test.jsx` (créer), `src/modules/scolarite/lib/format.test.js` (créer)

**Interfaces :**
- Produces : `useGardeModifications(actif: boolean, message = 'Des modifications ne sont pas enregistrées. Quitter quand même ?') -> { confirmerAbandon: () => Promise<boolean> }`.
  - Si `actif` : `beforeunload` armé, et `useBlocker` bloque la navigation puis demande `confirmer({ titre: message, libelleConfirmer: 'Quitter sans enregistrer', destructif: true })` (`@/lib/confirmer`) → `blocker.proceed()` ou `blocker.reset()`.
  - `confirmerAbandon()` sert aux changements internes à la page : renvoie `true` tout de suite si `!actif`.
- Produces : `erreurNote(texte: string) -> string | null` dans `scolarite/lib/format.js` : `''` → `null` ; accepte la virgule ; hors 0–20 ou non numérique → `'Note entre 0 et 20.'`.

- [ ] **Step 1 : tests `format.test.js`** : `erreurNote('')` → `null` ; `'12,5'` → `null` ; `'20'` → `null` ; `'21'`, `'-1'`, `'abc'` → `'Note entre 0 et 20.'`.
- [ ] **Step 2 : tests `useGardeModifications.test.jsx`** (`createMemoryRouter`, deux routes)
  - `actif` + navigation vers `/autre` → la boîte de confirmation s'ouvre ; « Rester » → la route ne change pas.
  - `inactif` → la navigation passe sans confirmation.
- [ ] **Step 3 : tests `SaisieNotes.test.jsx`** (api mockée : une grille de 2 lignes)
  - `note hors bornes` : saisir `25` → message `Note entre 0 et 20.` sous l'étudiant, bouton Enregistrer désactivé.
  - `changer d'EC avec un brouillon` : saisir `12`, choisir un autre EC → confirmation ; « Rester » → la valeur `12` est toujours dans la cellule.
  - `ligne modifiée` : après saisie, la cellule Moyenne affiche la pastille « Non enregistrée » au lieu de `…`.
  - `barre d'enregistrement` : avec 1 modification, un second bouton `Enregistrer (1)` est rendu dans une barre `sticky bottom-0`.
- [ ] **Step 4 :** lancer les trois fichiers → FAIL.
- [ ] **Step 5 : écrire `erreurNote` et `useGardeModifications`.**
- [ ] **Step 6 : `SaisieNotes`**
  - `useGardeModifications(nbModifies > 0)`. `changerSelection` devient `async` et commence par `if (!(await confirmerAbandon())) return;`.
  - L'erreur locale `erreurNote(valeur)` se fusionne avec l'erreur serveur de la cellule (même affichage). Enregistrer est désactivé tant qu'une erreur locale existe.
  - `<thead>` en `sticky top-0 z-10 bg-muted`.
  - Barre `sticky bottom-0` (carte, ombre `shadow-flottant`) visible si `nbModifies > 0`, contenant « Annuler les modifications » (vide le brouillon) et le même bouton Enregistrer.
  - Moyenne d'une ligne modifiée : `<Pastille ton="ambre" point={false}>Non enregistrée</Pastille>`.
- [ ] **Step 7 :** relancer les trois fichiers → PASS ; `npx vitest run` → tout PASS.
- [ ] **Step 8 : commit** `feat(scolarite): garde des notes non enregistrées, contrôle 0–20, barre d'enregistrement`

---

### Task 5 : Cadre des modules (C1, C2, C3, C6, D4)

**Files :**
- Modify : `src/app/ModuleShell.jsx`, `src/app/MenuUtilisateur.jsx`
- Create : `src/app/ModuleShell.test.jsx`

**Interfaces :**
- Consumes : `Sheet, SheetContent, SheetTitle` de `@/components/ui/sheet`.

- [ ] **Step 1 : tests** (module de test à 2 entrées de menu, `MemoryRouter` sur la première)
  - `un seul titre de niveau 1 ou 2 dans la barre du haut` : `within(banner).queryByRole('heading')` → `null` ; le fil d'Ariane est un `nav` « Fil d’Ariane » dont le dernier élément a `aria-current="page"`.
  - `déconnexion unique` : `getAllByText('Déconnexion')` (menus ouverts compris) → 1 élément, dans le menu de l'avatar.
  - `menu mobile` : clic sur « Ouvrir le menu de navigation » → `getByRole('dialog')` ; `{Escape}` → dialogue fermé ; rouvrir, cliquer la 2ᵉ entrée → dialogue fermé et entrée active.
  - `focus visible` : le déclencheur de `MenuUtilisateur` et le bouton du menu mobile ont la classe `focus-visible:ring-2`.
- [ ] **Step 2 :** `npx vitest run src/app/ModuleShell.test.jsx` → FAIL.
- [ ] **Step 3 : implémenter**
  - Fil d'Ariane : remplacer les `<h2>` par des `<span>` ; le dernier porte `aria-current="page"`.
  - Retirer le bouton Déconnexion de `ModuleSidebar` (garder « Tous les modules »).
  - Menu mobile : remplacer le bloc `menuMobile && (...)` par `<Sheet open onOpenChange side="left">` contenant `ModuleSidebar`, avec un `SheetTitle` en `sr-only` (« Navigation »).
  - `focus:outline-none` → `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring` sur les deux boutons.
  - Nom de l'université : `truncate` → `line-clamp-2`.
- [ ] **Step 4 :** relancer → PASS ; `npx vitest run src/modules/moi` → PASS (MoiShell utilise ModuleShell).
- [ ] **Step 5 : commit** `fix(shell): titre unique, menu mobile accessible, déconnexion dans le menu de l'avatar`

---

### Task 6 : Couleurs, contraste et lisibilité (D1, D2, D3, D5, E4)

**Files :**
- Modify : `src/index.css` (`:root`), `src/app/modules.js` (`couleur`), `src/components/ui/toast.jsx:69`, `src/components/shared/DataTable.jsx:116,122`, `src/modules/scolarite/pages/SaisieNotes.jsx` (thead), `src/app/ModuleShell.jsx` (libellé « Module »)
- Create : `src/lib/contraste.js`, `src/lib/contraste.test.js`

**Interfaces :**
- Produces : `ratioContraste(hslA: string, hslB: string) -> number` (triplets « H S% L% » comme dans `index.css`) ; `variablesRacine(css: string) -> Record<string, string>` (lit le bloc `:root`).

- [ ] **Step 1 : tests `contraste.test.js`** (lire `index.css` avec `fs` et `?raw`, importer `REGISTRE`)
  - `--warning`, `--success`, `--info`, `--destructive`, `--primary` : ≥ 4,5 sur `0 0% 100%` et ≥ 4,5 sur la teinte à 10 % (mélange 10 % couleur / 90 % blanc).
  - `--input` : ≥ 3 sur blanc.
  - Chaque `REGISTRE[i].couleur` : ≥ 4,5 sur blanc (le blanc est aussi posé dessus dans la barre latérale).
  - Écart de teinte entre deux modules quelconques ≥ 20°, sauf Paramètres (gris, saturation < 20 %).
- [ ] **Step 2 :** `npx vitest run src/lib/contraste.test.js` → FAIL.
- [ ] **Step 3 : écrire `contraste.js`** (formule WCAG 2.x : luminance relative, (L1+0,05)/(L2+0,05)).
- [ ] **Step 4 : ajuster les valeurs** (points de départ calculés, à affiner jusqu'à ce que le test passe) :
  - variables : `--warning: 35 92% 32%` · `--success: 147 70% 28%` · `--info: 213 82% 45%` · `--input: 40 9% 56%`.
  - couleurs des modules : `edt 192 82% 32%` · `finance 44 90% 30%` · `logistique 18 85% 42%`.
  - Le commentaire de `TuileModule.jsx` sur `amber-700` reste vrai : ne pas y toucher.
- [ ] **Step 5 : lisibilité**
  - `text-[11px]` → `text-xs` dans les en-têtes de `DataTable`, le `thead` de `SaisieNotes` et le libellé « Module » de la barre latérale.
  - Croix des toasts : retirer `opacity-0` et `group-hover:opacity-100`.
- [ ] **Step 6 :** relancer → PASS ; `npx vitest run` → tout PASS.
- [ ] **Step 7 : commit** `fix(theme): contrastes WCAG des variables et des couleurs de module, textes 12 px`

---

### Task 7 : Tableaux sur mobile et cibles tactiles (E2, E3)

**Files :**
- Modify : `src/components/shared/DataTable.jsx`, `src/app/lanceur/AccesRapides.jsx`
- Create : `src/components/shared/DataTable.test.jsx`

**Interfaces :**
- Produces : `DataTable` accepte `colonnePrincipale?: string` (clé de la colonne affichée en titre de carte ; par défaut `columns[0].key`). Les autres props ne changent pas.

- [ ] **Step 1 : tests**
  - `vue cartes` : 2 lignes → un conteneur `md:hidden` avec 2 `li`. Chaque carte montre la valeur principale, puis les autres colonnes en paires libellé / valeur (`dl`).
  - `état vide en cartes` : `data=[]` → le message `emptyMessage` est présent dans la vue cartes.
  - `actions en cartes` : avec `onEdit` et `actionsEnMenu`, le bouton « Actions pour … » de la carte a la classe `size-10`.
  - Le `<table>` est dans un conteneur `hidden md:block`.
- [ ] **Step 2 :** `npx vitest run src/components/shared/DataTable.test.jsx` → FAIL.
- [ ] **Step 3 : implémenter** la liste de cartes `md:hidden` (mêmes états chargement / erreur / vide que le tableau) et le tableau dans `hidden md:block`. Cartes : déclencheur d'actions en `size-10`, boutons Modifier / Supprimer en `h-10`.
- [ ] **Step 4 : `AccesRapides`** : liens en `inline-flex min-h-10 items-center px-3`.
- [ ] **Step 5 :** relancer → PASS ; `npx vitest run` → tout PASS (les tests qui comptent des lignes de tableau peuvent devoir cibler `within(table)`).
- [ ] **Step 6 : commit** `feat(datatable): vue en cartes sous 768 px, cibles tactiles de 40 px`

---

### Task 8 : Planning sur mobile et semaine vide (E1, F9)

**Files :**
- Modify : `src/modules/edt/components/PlanningGrid.jsx`
- Create : `src/modules/edt/components/PlanningGrid.test.jsx`

**Interfaces :**
- Produces : `vuePlanning(largeur: number) -> 'timeGridDay' | 'timeGridWeek'` exportée de `PlanningGrid.jsx` (seuil : `< 768` → jour).

- [ ] **Step 1 : tests**
  - `vuePlanning(375)` → `'timeGridDay'` ; `vuePlanning(768)` → `'timeGridWeek'`.
  - `semaine vide` : `events=[]`, `isLoading=false` → texte « Aucune séance sur cette période. » visible au-dessus de la grille.
- [ ] **Step 2 :** `npx vitest run src/modules/edt/components/PlanningGrid.test.jsx` → FAIL.
- [ ] **Step 3 : implémenter**
  - `initialView={vuePlanning(window.innerWidth)}`. Écouter `matchMedia('(max-width: 767px)')` pour appeler `getApi().changeView(...)` au changement.
  - Titre en vue jour : date longue du jour (`Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })`).
  - Message de période vide.
- [ ] **Step 4 :** relancer → PASS ; `npx vitest run src/modules/edt` → PASS.
- [ ] **Step 5 : commit** `feat(edt): vue jour du planning sur mobile, message de période vide`

---

### Task 9 : Listes — recherche en direct, ordre des classes, superutilisateur (C4, C5, F5)

**Files :**
- Create : `src/hooks/useValeurDifferee.js`
- Modify : `src/modules/rh/components/ListeFiches.jsx`, `src/modules/scolarite/pages/Etudiants.jsx`, `src/modules/finance/pages/{Frais,Journal}.jsx`, `src/modules/scolarite/lib/format.js:14`, `src/modules/parametres/pages/Utilisateurs.jsx:87-89`, `erp/backend/core/api/utilisateurs.py:41`
- Test : `src/modules/scolarite/lib/format.test.js`, `src/modules/finance/pages/Frais.test.jsx` (créer), `erp/backend/core/tests/` (test de l'API utilisateurs existant)

**Interfaces :**
- Produces : `useValeurDifferee<T>(valeur: T, delaiMs = 300) -> T`.
- `optionsClasses(classes)` trie par `annee_libelle` croissant, puis `libelle`.
- API utilisateurs : champ en lecture seule `is_superuser: bool`.

- [ ] **Step 1 : tests**
  - `format.test.js` : classes `[L1 BCG 2027-2028, L2 INFO 2026-2027, L1 MIP 2026-2027]` → libellés dans l'ordre `L1 MIP — 2026-2027`, `L2 INFO — 2026-2027`, `L1 BCG — 2027-2028` (l'ordre suit `annee_libelle` puis `libelle`).
  - `Frais.test.jsx` (timers factices) : taper « BAK » → après 300 ms, `api.listerFrais` est appelé une seule fois de plus, avec `q: 'BAK'` et sans `page`.
  - Backend : `GET /api/core/utilisateurs/` par un superutilisateur → l'entrée `admin` contient `"is_superuser": true`.
- [ ] **Step 2 :** lancer → FAIL.
- [ ] **Step 3 : implémenter**
  - Hook de valeur différée. Dans les 4 pages, un `useEffect` sur la valeur différée appelle `choisir({ q, page: '' })`.
  - Garder le `<form>` et le bouton loupe (Entrée reste immédiat).
  - `optionsClasses` trié. `is_superuser` ajouté aux `fields` en `read_only_fields`.
  - Colonne Droits : `u.is_superuser` → `<Badge>Tous les modules (superutilisateur)</Badge>`.
- [ ] **Step 4 :** relancer → PASS ; `npx vitest run` et `manage.py test core` → PASS.
- [ ] **Step 5 : commit** `feat(listes): recherche pendant la frappe, classes de l'année en cours d'abord, superutilisateur affiché`

---

### Task 10 : États de chargement et d'erreur partagés (F2)

**Files :**
- Create : `src/components/shared/EtatRequete.jsx`, `src/components/shared/EtatRequete.test.jsx`
- Modify : `src/modules/finance/pages/TableauDeBord.jsx`, `src/modules/rh/pages/TableauDeBord.jsx`, `src/modules/logistique/pages/TableauDeBord.jsx`, `src/modules/scolarite/pages/SaisieNotes.jsx`

**Interfaces :**
- Produces : `<EtatRequete requete={UseQueryResult} lignes={3}>{(data) => ReactNode}</EtatRequete>`.
  - Chargement → `lignes` blocs `animate-pulse` dans des `.carte`, avec `aria-busy="true"`.
  - Erreur → `role="alert"` avec `erreursServeur(error).global` et un bouton « Réessayer » qui appelle `requete.refetch()`.
  - Sinon → `children(data)`.

- [ ] **Step 1 : tests** : chargement → `aria-busy` présent ; erreur → alerte, puis clic sur « Réessayer » → `refetch` appelé ; succès → contenu rendu.
- [ ] **Step 2 :** `npx vitest run src/components/shared/EtatRequete.test.jsx` → FAIL.
- [ ] **Step 3 : écrire `EtatRequete`.** L'utiliser dans les 3 tableaux de bord (fin du blocage sur « Chargement… ») et dans `SaisieNotes` pour `grille`.
- [ ] **Step 4 :** relancer → PASS ; `npx vitest run` → tout PASS.
- [ ] **Step 5 : commit** `feat(frontend): états de chargement et d'erreur communs, bouton Réessayer`

---

### Task 11 : Polices et nettoyage (H1, H2)

**Files :**
- Modify : `erp/frontend/package.json`, `package-lock.json`, `src/main.jsx`, `src/index.css:1`, `tailwind.config.js` (`brand`)

- [ ] **Step 1 : dépendances** : `npm i @fontsource-variable/inter` puis `npm rm @fontsource-variable/geist`.
- [ ] **Step 2 : Inter** : `import '@fontsource-variable/inter';` dans `main.jsx`. Supprimer l'`@import` Google de `index.css:1`. `font-family: 'Inter Variable', sans-serif` dans `body`.
- [ ] **Step 3 : couleurs inutilisées** : supprimer `brand` de `tailwind.config.js`. `grep -rn "brand-" src` → aucun résultat.
- [ ] **Step 4 : vérifier** : `npx vite build` sans erreur ; dans l'app, `document.fonts` contient `Inter Variable` chargée et aucune requête vers `fonts.googleapis.com` pour Inter. Fraunces reste dans `index.html` (charte de connexion).
- [ ] **Step 5 :** `npx vitest run` → tout PASS.
- [ ] **Step 6 : commit** `chore(frontend): Inter hébergée localement, retrait de Geist et des couleurs brand`

---

## Vérification finale

- `npx vitest run` et `npx eslint .` (depuis `erp/frontend`) → verts. `manage.py test core finance` → vert.
- App lancée avec `seed_demo`, à 1440 px puis 375 px :
  - saisie de notes avec un brouillon puis clic sur « Tous les modules » → confirmation ;
  - « Nouvel étudiant » validé par Entrée ;
  - menu mobile fermé par Échap ;
  - Frais en cartes ;
  - planning en vue jour ;
  - « 26,9 % » identique sur le launchpad et le tableau de bord Finance.
