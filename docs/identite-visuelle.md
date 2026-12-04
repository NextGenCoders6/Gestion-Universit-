# Charte de l'identité visuelle — ERP UCCB

Une seule identité, une seule source : les jetons de `erp/frontend/src/index.css`.
Conception : `docs/superpowers/specs/2026-11-26-identite-visuelle-design.md`.

## Palette

| Jeton | Valeur (HSL) | Usage |
|---|---|---|
| `--uccb-vert` (= `--primary`) | `147.6 83.4% 26.1%` (#0B7A3E) | actions, liens, focus, jour courant |
| `--uccb-or` | `46 100% 48%` | accent rare : indicateur actif, signature, fonds sombres |
| `--uccb-or-texte` | `42 85% 28%` | or en texte sur fond clair |
| `--uccb-rouge` (= `--destructive`) | `350 85% 42%` | signature et danger / erreur, rien d'autre |
| `--success` / `--warning` / `--info` | voir `index.css` | statuts |
| `--pastille-violet` | `262 55% 48%` | catégorie sans sens de statut |
| `--graphique-1` à `-7` | voir `index.css` | séries des graphiques, dans cet ordre |

- Jamais l'or (`--uccb-or`) en texte sur blanc : il est illisible (1,7:1). Utiliser `uccb-or-texte`.
- Neutres chauds (`--canvas`, `--border`, `--muted`…) pour tout le reste.
- Chaque module a sa couleur d'accent (`app/modules.js`) : saturation 55–70 %,
  clarté 30–48 %, texte blanc lisible dessus.

## Logo

- **Logo officiel** (`assets/marque/logo-uccb.svg`) : intouchable, ni couleurs ni tracés.
  Taille minimale 48 px ; zone de protection autour = ¼ de sa largeur.
- **Pictogramme** (`assets/marque/pictogramme-uccb.svg`) : le logo sans le texte, pour
  toute taille sous 48 px (barre latérale, launchpad, favicon).
- À côté du pictogramme, le nom s'écrit en Inter : « UCCB » en gras, la suite
  (« · ERP », nom de l'université) en poids normal et couleur atténuée.
- Dans la barre latérale des modules, l'en-tête porte la marque seule : « UCCB » en gras,
  « Université Catholique du Congo-Brazzaville » dessous (deux lignes au plus). Ni nom de
  module (il est dans la barre du haut) ni « ERP », mot que les utilisateurs ne connaissent pas.

## Signature

La bande tricolore vert / or / rouge (`components/shared/BandeTricolore.jsx`) est
réservée à la page de connexion. Nulle part ailleurs : elle a été retirée de la barre
latérale et du launchpad (novembre 2026), où elle chargeait l'écran.

## Typographie

Inter seule, hébergée avec l'application (aucune police externe), chargée avec son axe de
taille optique (`@fontsource-variable/inter/opsz.css`) : les grands corps prennent
automatiquement le dessin « Display » d'Inter, plus serré.

| Classe | Rendu | Usage |
|---|---|---|
| `titre-page` | 24 px, 600 | titre de page (`PageHeader`) |
| `titre-section` | 18 px, 600 | section d'une page |
| `titre-carte` | 15 px, 600 | titre de carte |
| `titre-groupe` | 15 px, 600 | groupe de tuiles ou de liens (launchpad) |
| `chiffre-tuile` | 36 px, 600, tabulaire | chiffre vivant d'une tuile du launchpad |
| texte | 14 px | courant |
| légende | 12 px | aides, métadonnées |

Pas de libellé en majuscules espacées au-dessus d'un contenu : les titres de groupe sont
en casse de phrase.

Chiffres comparés (montants, notes, heures) : classe `chiffres` ou tableau (tabulaires).

## Statuts

Pastilles, alertes et décisions passent par `classeTon(ton)` de `lib/tons.js`
(`vert`, `rouge`, `ambre`, `bleu`, `violet`, `gris`) : fond teinté, texte et liseré sur
les jetons, lisibles en clair comme en sombre.

Une alerte ne repose jamais sur la seule couleur : texte en `--warning` **et** icône
d'alerte (ex. ligne de détail d'une tuile du launchpad).

## Règle

**Pas de couleur hors jetons.** Ni palette Tailwind brute (`amber-700`, `red-50`…),
ni hexadécimal dans `src/app`, `src/components`, `src/modules`, `src/features`.
La règle est gardée par `src/lib/jetons.test.js` ; les contrastes, par
`src/lib/contraste.test.js`.
