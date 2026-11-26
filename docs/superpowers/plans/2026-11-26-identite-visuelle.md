# Identité visuelle — Plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une seule identité UCCB (jetons de marque, logo décliné, Inter seule, couleurs de modules / statuts / graphiques unifiées) appliquée à toute l'application, page de connexion comprise.

**Architecture:** Toutes les couleurs naissent dans `src/index.css` (triplets HSL, `:root` et `.dark`), sont exposées par `tailwind.config.js`, et sont gardées par des tests : contraste WCAG (`src/lib/contraste.test.js`) et interdiction des palettes Tailwind brutes et des hexadécimaux (`src/lib/jetons.test.js`). Les tons de statut sont centralisés dans `src/lib/tons.js`. Le logo officiel n'est pas modifié ; un pictogramme sans texte en est extrait.

**Tech Stack:** React 18, Vite, Tailwind 3, Vitest + Testing Library (jsdom). Commandes lancées depuis `erp/frontend/`.

**Spec:** `docs/superpowers/specs/2026-11-26-identite-visuelle-design.md`

## Global Constraints

- Aucune nouvelle dépendance npm.
- Le fichier du logo officiel reste identique à l'octet près : SHA-256 `8f32241b1841a5b31b1dd9b8640ff46fc44f06e76ec62dbdef02478ec7d0ce58`.
- Aucune police chargée depuis un CDN ; Inter (`@fontsource-variable/inter`) seule.
- Tout nouveau jeton a une valeur `:root` et, si elle change en sombre, une valeur `.dark`.
- Toute couleur Tailwind utilisée avec opacité (`bg-x/10`) est déclarée avec `/ <alpha-value>`.
- Textes et commentaires en français, comme le reste du code.
- Messages de commit : Conventional Commits en français, terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Mode sombre** : l'app n'a pas de bascule ; les jetons `.dark` peuvent être faux sans qu'aucun écran ne le montre. Attendu : pastilles, destructive et violet lisibles sur la carte sombre. Test ajouté en Task 1 (lecture du bloc `.dark`).
2. **Classes Tailwind non générées** : une couleur sans `<alpha-value>` ou une classe construite dynamiquement disparaît du CSS sans erreur. Attendu : `bg-pastille-violet/10`, `bg-uccb-or` présents dans le CSS de build. Vérification en Task 7.
3. **Pictogramme à 16 px** (onglet du navigateur) : doit rester reconnaissable. Vérification visuelle en Task 7.
4. **Cartes de séances FullCalendar** (EDT, vue semaine et vue jour mobile) avec les nouveaux tons : texte lisible sur fond teinté. Vérification visuelle en Task 7.
5. **Bande tricolore au-dessus du halo de la barre latérale et dans le tiroir mobile** : visible, sans décaler la mise en page. Vérification visuelle en Task 7.

---

### Task 1: Jetons de marque

**Files:**
- Modify: `src/index.css` (blocs `:root` et `.dark`)
- Modify: `tailwind.config.js` (`colors.uccb`, nouvelle couleur `pastille-violet`)
- Modify: `src/lib/contraste.js` (`variablesRacine`)
- Test: `src/lib/contraste.test.js`

**Interfaces:**
- Produces: variables CSS `--uccb-vert`, `--uccb-or`, `--uccb-or-texte`, `--uccb-rouge`, `--pastille-violet`, `--graphique-1` … `--graphique-7` ; classes Tailwind `uccb-vert`, `uccb-or`, `uccb-or-texte`, `uccb-rouge`, `pastille-violet` (toutes avec opacité) ; `variablesRacine(css: string, selecteur = ':root'): Record<string, string>`.

- [ ] **Step 1: Write the failing tests** dans `src/lib/contraste.test.js`

```js
const SOMBRE = variablesRacine(fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8'), '.dark');
const CARTE_SOMBRE = '222 18% 10%';

// Ajouter '--uccb-vert', '--uccb-rouge', '--uccb-or-texte', '--pastille-violet'
// à la liste it.each existante (texte lisible sur blanc et sur sa teinte).

describe('Jetons de marque', () => {
  it('--primary reprend --uccb-vert', () => expect(VARIABLES['--primary']).toBe(VARIABLES['--uccb-vert']));
  it('--destructive reprend --uccb-rouge', () => expect(VARIABLES['--destructive']).toBe(VARIABLES['--uccb-rouge']));
  it("--uccb-or se détache de la barre latérale (3:1)", () =>
    expect(ratioContraste(VARIABLES['--uccb-or'], VARIABLES['--sidebar'])).toBeGreaterThanOrEqual(3));
  it.each(['--destructive', '--pastille-violet', '--success', '--warning', '--info'])('%s sombre : lisible sur la carte sombre', (nom) =>
    expect(ratioContraste(SOMBRE[nom], CARTE_SOMBRE)).toBeGreaterThanOrEqual(4.5));
});

describe('Palette des graphiques', () => {
  const noms = Array.from({ length: 7 }, (_, i) => `--graphique-${i + 1}`);
  it.each(noms)('%s : 3:1 sur carte claire et sombre', (nom) => {
    expect(ratioContraste(VARIABLES[nom], BLANC)).toBeGreaterThanOrEqual(3);
    expect(ratioContraste(VARIABLES[nom], CARTE_SOMBRE)).toBeGreaterThanOrEqual(3);
  });
  it('commence par le vert UCCB', () => expect(parseFloat(VARIABLES['--graphique-1'])).toBeCloseTo(147.6, 1));
});
```

- [ ] **Step 2: Run** `npx vitest run src/lib/contraste.test.js` — Expected: FAIL (`undefined` pour les nouveaux jetons, `selecteur` ignoré).

- [ ] **Step 3: Implement**
  - `variablesRacine(css, selecteur = ':root')` : même regex, sélecteur échappé (`.dark` doit viser le bloc `.dark { … }`).
  - `:root` :
    `--uccb-vert: 147.6 83.4% 26.1%;` `--uccb-or: 46 100% 48%;` `--uccb-or-texte: 42 85% 28%;` `--uccb-rouge: 350 85% 42%;`
    `--destructive: 350 85% 42%;` `--pastille-violet: 262 55% 48%;`
    `--graphique-1: 147.6 70% 30%;` `-2: 221 65% 50%;` `-3: 36 85% 40%;` `-4: 262 50% 55%;` `-5: 330 60% 48%;` `-6: 190 70% 34%;` `-7: 215 16% 50%;`
    Corriger le commentaire d'en-tête (« #0B7A3F » → « #0B7A3E »).
  - `.dark` : `--uccb-or-texte: 46 100% 60%;` `--uccb-rouge: 350 75% 60%;` `--destructive: 350 75% 60%;` `--pastille-violet: 262 60% 70%;` (graphiques : pas de surcharge).
  - `tailwind.config.js` : `uccb: { vert, or, 'or-texte', rouge }` en `hsl(var(--uccb-…) / <alpha-value>)` ; garder provisoirement `green`, `yellow`, `red` pointant sur les mêmes variables et `ink`, `paper` inchangés (retirés en Task 6) ; ajouter `'pastille-violet': 'hsl(var(--pastille-violet) / <alpha-value>)'`.
  Si un test de contraste échoue, ajuster la clarté de la valeur fautive par pas de 2 % et reporter la valeur retenue dans la spec (5.1).

- [ ] **Step 4: Run** `npx vitest run src/lib/contraste.test.js` — Expected: PASS.

- [ ] **Step 5: Commit** `feat(theme): jetons de marque UCCB, palette des graphiques et contrôles du mode sombre`

---

### Task 2: Couleurs des modules

**Files:**
- Modify: `src/app/modules.js` (champ `couleur` de chaque module ; commentaire de `CANVAS_MON_ESPACE` sans hexadécimal)
- Test: `src/lib/contraste.test.js` (bloc « Couleurs des modules »)

- [ ] **Step 1: Write the failing test**

```js
it('même famille : saturation 55–70 %, clarté 30–48 %', () => {
  for (const m of REGISTRE.filter((x) => parseFloat(x.couleur.split(/\s+/)[1]) >= 20)) {
    const [, s, l] = m.couleur.split(/\s+/).map(parseFloat);
    expect(s, m.code).toBeGreaterThanOrEqual(55); expect(s, m.code).toBeLessThanOrEqual(70);
    expect(l, m.code).toBeGreaterThanOrEqual(30); expect(l, m.code).toBeLessThanOrEqual(48);
  }
});
```

- [ ] **Step 2: Run** `npx vitest run src/lib/contraste.test.js` — Expected: FAIL (scolarite, edt, rh, finance, logistique hors plage).

- [ ] **Step 3: Implement** — valeurs : scolarite `221 65% 42%`, edt `190 70% 32%`, rh `262 55% 48%`, finance `36 70% 32%`, logistique `16 70% 40%` ; parametres inchangé (`215 16% 42%`). Commentaire de `CANVAS_MON_ESPACE` : remplacer « proche de #E4E8E3 éclairci » par « vert sauge très clair ».

- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS (dont l'écart de teinte ≥ 20° existant et `modules.test.js`).

- [ ] **Step 5: Commit** `feat(theme): couleurs des modules d'une même famille`

---

### Task 3: Tons de statut, graphiques et garde « pas de couleur hors jetons »

**Files:**
- Create: `src/lib/tons.js`
- Create: `src/lib/jetons.test.js` (garde)
- Create: `src/components/shared/Graphiques.test.jsx`
- Modify: `src/components/shared/Pastille.jsx`, `src/components/shared/Graphiques.jsx`
- Modify: `src/modules/edt/lib/constantes.js`, `src/modules/edt/components/SeanceCard.jsx`, `src/modules/edt/pages/Enseignements.jsx`
- Modify: `src/modules/scolarite/lib/format.js`, `src/modules/scolarite/pages/Deliberation.jsx`, `src/modules/scolarite/pages/Promotion.jsx`
- Modify: `src/modules/finance/lib/format.js`, `src/modules/finance/pages/TableauDeBord.jsx`, `src/modules/finance/pages/DossierFrais.jsx`
- Modify: `src/modules/logistique/pages/Bus.jsx`, `src/modules/logistique/pages/TableauDeBord.jsx`
- Modify: `src/modules/moi/pages/MesNotes.jsx`, `src/modules/rh/components/TablesVacations.jsx`
- Modify: `src/app/lanceur/TuileModule.jsx`, `src/app/Lanceur.test.jsx`, `src/components/ui/toast.jsx`

**Interfaces:**
- Consumes: classes `success`, `warning`, `info`, `destructive`, `pastille-violet` (Task 1) ; variables `--graphique-1…7`.
- Produces: `TONS: Record<'vert'|'rouge'|'ambre'|'bleu'|'violet'|'gris', string>` et `classeTon(ton: string): string` (repli sur `gris`) dans `src/lib/tons.js` ; constante `DOSSIERS_SURVEILLES` dans `jetons.test.js` (Task 6 y ajoute `src/features`).

- [ ] **Step 1: Write the failing tests**

`src/lib/jetons.test.js` :
```js
const DOSSIERS_SURVEILLES = ['src/app', 'src/components', 'src/modules'];
const PALETTE_BRUTE = /\b(?:bg|text|ring|border|fill|stroke|from|to|divide)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;
const HEXA = /#[0-9a-fA-F]{6}\b/;
// Parcourt récursivement (fs.readdirSync(dir, { recursive: true })) les .js/.jsx hors *.test.*
it.each(fichiers)('%s : couleurs par jetons uniquement', (f) => {
  const texte = fs.readFileSync(f, 'utf8');
  expect(texte).not.toMatch(PALETTE_BRUTE);
  expect(texte).not.toMatch(HEXA);
});
```
`src/lib/tons` (dans le même fichier) : `classeTon('ambre')` contient `text-warning` ; `classeTon('inconnu')` égale `TONS.gris`.
`Graphiques.test.jsx` : `render(<Anneau segments={[{ libelle: 'A', valeur: 1 }, { libelle: 'B', valeur: 1 }]} />)` ; les deux `circle[stroke]` de segments ont `stroke` = `hsl(var(--graphique-1))` puis `hsl(var(--graphique-2))`.
`Lanceur.test.jsx` lignes 61–63 : `text-amber-700` → `text-warning`.

- [ ] **Step 2: Run** `npx vitest run src/lib/jetons.test.js src/components/shared/Graphiques.test.jsx src/app/Lanceur.test.jsx` — Expected: FAIL, la garde liste les fichiers ci-dessus.

- [ ] **Step 3: Implement**
  - `TONS` (chaînes littérales, nécessaires au JIT) : `vert` = `bg-success/10 text-success ring-success/20 dark:bg-success/15` ; `rouge` idem avec `destructive` ; `ambre` avec `warning` ; `bleu` avec `info` ; `violet` avec `pastille-violet` ; `gris` = `bg-muted text-muted-foreground ring-border`.
  - `Pastille.jsx` lit `TONS`.
  - `Graphiques.jsx` : `PALETTE` = `hsl(var(--graphique-1))` … `hsl(var(--graphique-7))` ; mettre à jour le commentaire.
  - EDT, `SEANCE_COLORS` (forme `{ bg, text, border }` conservée) : CM → `info`, TD → `success`, TP → `pastille-violet` (`bg-x/10`, `text-x`, `border-x/30`). `STATUT_COLORS` : brouillon → `bg-muted text-muted-foreground border-border` ; confirmée → `success` ; annulée → `destructive` ; reportée → `warning` ; actif → `success` + `rounded-full`. Replis de `SeanceCard` → `bg-muted`, `border-border`, `text-foreground`.
  - Blocs d'alerte ambre (Bus, logistique/TableauDeBord, MesNotes, Deliberation, Promotion l.66, finance/format `partielle`) : `classeTon('ambre')` + leurs classes de mise en page ; `border-amber-300` → `border-warning/30`.
  - `couleurDecision` : `ring-1 ring-inset ` + `classeTon('vert' | 'rouge')`. finance/TableauDeBord l.52–53 : `classeTon('rouge'|'ambre')` + `hover:bg-destructive/15` / `hover:bg-warning/15`.
  - `text-amber-700` → `text-warning` (Enseignements, DossierFrais, TablesVacations, Promotion l.63, TuileModule).
  - `toast.jsx` : `red-300/red-50/red-400/red-600` → `destructive-foreground/70`, `destructive-foreground`, `destructive-foreground/50`, `ring-offset-destructive`.

- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS.

- [ ] **Step 5: Commit** `refactor(theme): statuts, séances et graphiques sur les jetons, garde contre les couleurs brutes`

---

### Task 4: Logo, pictogramme et favicon

**Files:**
- Move: `src/assets/login/logo-uccb.svg` → `src/assets/marque/logo-uccb.svg` (`git mv`, sans modification)
- Create: `src/assets/marque/pictogramme-uccb.svg`
- Create: `src/assets/marque/marque.test.js`
- Replace: `public/favicon.svg` (copie du pictogramme) ; Create: `public/apple-touch-icon.png`
- Delete: `public/icons.svg` (reste du gabarit Vite, référencé nulle part)
- Modify: `index.html` (liens d'icônes), imports dans `src/features/auth/LoginPage.jsx`, `src/features/auth/Formulaire.jsx`, `src/app/Lanceur.jsx`, `src/app/ModuleShell.jsx`

**Interfaces:**
- Produces: `@/assets/marque/logo-uccb.svg`, `@/assets/marque/pictogramme-uccb.svg`.

- [ ] **Step 1: Write the failing test** `marque.test.js` (lecture disque, `crypto.createHash('sha256')`)
  - le SHA-256 de `src/assets/marque/logo-uccb.svg` vaut `8f32241b1841a5b31b1dd9b8640ff46fc44f06e76ec62dbdef02478ec7d0ce58` ;
  - le pictogramme ne contient aucun des remplissages du texte : `#3FAC28`, `#D2CD39`, `#BA1C1D` ;
  - chacun des trois attributs `d` des chemins `#27E305`, `#FCFC09`, `#F50505` du logo figure à l'identique dans le pictogramme ;
  - `public/favicon.svg` a le même contenu que le pictogramme.

- [ ] **Step 2: Run** `npx vitest run src/assets/marque/marque.test.js` — Expected: FAIL (fichiers absents).

- [ ] **Step 3: Implement**
  - Pictogramme : en-tête `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 28 466 466" role="img" aria-label="Université Catholique du Congo-Brazzaville">`, puis les trois chemins `#27E305`, `#FCFC09`, `#F50505` copiés tels quels du logo. (Les trois autres chemins sont uniquement les lettres.)
  - `apple-touch-icon.png` 180 × 180, fond blanc, pictogramme centré avec 12 px de marge : rendu par un `<canvas>` (par exemple dans le navigateur intégré, `toDataURL('image/png')`), sans dépendance.
  - `index.html` : garder `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`, ajouter `<link rel="apple-touch-icon" href="/apple-touch-icon.png" />`.
  - `LoginPage` et `Formulaire` importent le logo complet ; `Lanceur` (en-tête) et `ModuleShell` (barre latérale) importent le pictogramme.

- [ ] **Step 4: Run** `npx vitest run && npm run build` — Expected: PASS, build sans erreur.

- [ ] **Step 5: Commit** `feat(marque): pictogramme sans texte, favicon UCCB, logo officiel inchangé`

---

### Task 5: Bande tricolore et typographie

**Files:**
- Create: `src/components/shared/BandeTricolore.jsx`, `src/components/shared/BandeTricolore.test.jsx`, `src/components/shared/PageHeader.test.jsx`
- Modify: `src/index.css` (`@layer components`), `src/components/shared/PageHeader.jsx`
- Modify: `src/app/ModuleShell.jsx` (haut de l'`aside`), `src/app/Lanceur.jsx` (en-tête), `src/features/auth/LoginPage.jsx` (bandeau, Fraunces)
- Modify: `index.html` (retrait des deux `preconnect` et de la feuille Fraunces)
- Test: `src/lib/jetons.test.js`

**Interfaces:**
- Consumes: classes `bg-uccb-vert`, `bg-uccb-or`, `bg-uccb-rouge` (Task 1).
- Produces: `BandeTricolore({ className?: string })` (défaut : `h-[3px]`, `aria-hidden`) ; classes `titre-page`, `titre-section`, `titre-carte`.

- [ ] **Step 1: Write the failing tests**
  - `BandeTricolore.test.jsx` : le conteneur a `aria-hidden="true"` et trois enfants portant, dans l'ordre, `bg-uccb-vert`, `bg-uccb-or`, `bg-uccb-rouge` ; `className="h-2"` remplace la hauteur par défaut.
  - `PageHeader.test.jsx` : le `h1` a la classe `titre-page`.
  - `jetons.test.js` : `index.html` ne contient ni `fonts.googleapis` ni `fonts.gstatic` ; aucun fichier surveillé ne contient `Fraunces` (ajouter `src/features` à la recherche de `Fraunces` dès maintenant).

- [ ] **Step 2: Run** `npx vitest run src/components/shared src/lib/jetons.test.js` — Expected: FAIL.

- [ ] **Step 3: Implement**
  - `index.css` : `.titre-page` = `text-2xl font-semibold leading-tight tracking-tight text-foreground` ; `.titre-section` = `text-lg font-semibold leading-snug tracking-tight text-foreground` ; `.titre-carte` = `text-[15px] font-semibold leading-snug text-foreground`.
  - `PageHeader` : `h1` en `titre-page text-balance` (remplace `text-[26px] …`).
  - Bande : `ModuleShell` en haut de l'`aside` (`absolute inset-x-0 top-0 z-10`, au-dessus du halo) ; `Lanceur` en haut de l'en-tête collant (`absolute inset-x-0 top-0`) ; `LoginPage` remplace le bandeau en ligne par `<BandeTricolore className="h-2 flex-none" />`.
  - `LoginPage` : retirer tous les `style={{ fontFamily: … }}` ; grand chiffre en `font-extrabold tracking-tight chiffres` en gardant `fontSize: 'clamp(96px, 12vw, 168px)'`.
  - À côté du pictogramme (Lanceur, ModuleShell) : « UCCB » en `font-bold`, suite en `font-normal text-muted-foreground` (barre latérale : `text-sidebar-muted`).

- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS.

- [ ] **Step 5: Commit** `feat(marque): bande tricolore comme signature, Inter seule et échelle de titres`

---

### Task 6: Page de connexion sur les jetons

**Files:**
- Modify: `src/features/auth/LoginPage.jsx`, `src/features/auth/Formulaire.jsx`, `tailwind.config.js`
- Test: `src/lib/jetons.test.js`, tests existants de `src/features/auth/`

- [ ] **Step 1: Write the failing test** — ajouter `'src/features'` à `DOSSIERS_SURVEILLES` ; ajouter : aucun fichier surveillé ne contient `uccb-green|uccb-yellow|uccb-red|uccb-ink|uccb-paper`.

- [ ] **Step 2: Run** `npx vitest run src/lib/jetons.test.js` — Expected: FAIL sur `Formulaire.jsx` (`#BDB8AE`, `uccb-*`) et `LoginPage.jsx`.

- [ ] **Step 3: Implement**
  - `Formulaire.jsx` : `border-[#BDB8AE]` → `border-input` ; `text-uccb-ink` → `text-foreground` ; `bg-white` → `bg-background` ; focus `border-primary ring-primary/20` ; erreurs `destructive` ; bouton `bg-primary text-primary-foreground` ; lien `text-primary`.
  - `LoginPage.jsx` : `bg-uccb-paper` → `bg-canvas` ; `bg-uccb-ink` (fond du carrousel) → `bg-sidebar` ; `border-uccb-ink` → `border-foreground` ; jour courant `bg-uccb-vert border-uccb-vert` ; puce active `bg-uccb-or`.
  - `tailwind.config.js` : retirer `uccb.green`, `yellow`, `red`, `ink`, `paper`.

- [ ] **Step 4: Run** `npx vitest run && npm run lint` — Expected: PASS (dont `LoginPage.test.jsx` et les autres tests d'auth).

- [ ] **Step 5: Commit** `refactor(auth): page de connexion sur les jetons de l'application`

---

### Task 7: Charte écrite et vérification finale

**Files:**
- Create: `docs/identite-visuelle.md`

- [ ] **Step 1: Write the charter** (une page) : palette (jetons, valeurs, usages ; l'or jamais en texte sur blanc, utiliser `uccb-or-texte`) ; logo officiel intouchable, pictogramme sous 48 px, zone de protection = ¼ de la largeur, taille minimale du logo complet 48 px ; bande tricolore réservée à la connexion, la barre latérale et l'en-tête du launchpad ; échelle `titre-page` / `titre-section` / `titre-carte` ; tons `classeTon()` ; règle « pas de couleur hors jetons », gardée par `src/lib/jetons.test.js`.

- [ ] **Step 2: Run** `npm test && npm run lint && npm run build` — Expected: tout vert.

- [ ] **Step 3: Check generated CSS** — `grep -l "bg-pastille-violet\\\\/10" dist/assets/*.css` et `grep -l "bg-uccb-or" dist/assets/*.css` — Expected: un fichier trouvé pour chacun.

- [ ] **Step 4: Visual check** (serveur de dev dans le navigateur intégré) : connexion, launchpad, une page par module, planning EDT (semaine et jour), en largeur bureau et 375 px. Mode sombre : ajouter la classe `dark` sur `<html>` depuis la console. Vérifier les points 1, 3, 4 et 5 de « Review Focus ». Noter tout écart et le corriger avant de commiter.

- [ ] **Step 5: Commit** `docs: charte de l'identité visuelle`
