# Audit UI/UX du frontend — constats

Date : 2026-11-25. Méthode : lecture du code de `erp/frontend/src`, puis app lancée en local
(`seed_demo`, compte `admin`), parcours de 12 écrans en 1440 px et 375 px, mesures faites dans le DOM
(dimensions, ordre de tabulation, titres) et calcul des contrastes WCAG à partir des variables de
`src/index.css`. Pas de capture d'écran (panneau navigateur masqué). « Mon espace » (étudiant,
enseignant) a seulement été lu dans le code.

Gravité : **B** bloquant ou perte de travail · **G** gêne réelle · **F** finition.

## Décisions existantes conservées

- Launchpad : tuiles `rounded-md` sans ombre, toile sauge → décidé par
  `specs/2026-11-21-launchpad-design.md`. Pas modifié.
- Charte de la page de connexion (bandeau tricolore, Fraunces, photos) → reprise par
  `specs/2026-11-21-acces-espace-personnel-design.md`. Seuls l'accessibilité et le comportement changent.
- Mode sombre : variables `.dark` présentes, jamais activées. Choix produit à faire, hors de ce lot.

## Constats

### A. Saisie et perte de données
- A1 (B) `SaisieNotes` : changer de classe ou d'EC vide le brouillon sans prévenir ; quitter la page aussi.
  L'app n'a ni `beforeunload` ni `useBlocker`.
- A2 (B) Notes non bornées 0–20 avant l'envoi.
- A3 (G) Bouton « Enregistrer » en haut seulement ; l'en-tête du tableau ne reste pas visible.
- A4 (G) La moyenne d'une ligne modifiée affiche « … ».

### B. Formulaires
- B1 (B) Entrée ne valide pas : `FormModal` a un bouton `type="button"` ; le login n'a pas de `<form>`.
- B2 (G) Boutons Annuler / Valider collés (0 px) : `sm:gap-0` dans `FormModal`.
- B3 (G) Champs obligatoires non annoncés (`required` / `aria-required` absents, astérisque `aria-hidden`).
- B4 (G) Erreurs non reliées au champ (ni `aria-invalid` ni `aria-describedby`).
- B5 (F) Libellés d'attente différents (« Veuillez patienter », « Connexion... »).

### C. Navigation
- C1 (G) Titre de page en double : `h2` dans la barre du haut puis `h1` du `PageHeader` ; `h2` avant `h1`.
- C2 (G) Déconnexion en double (barre latérale et menu de l'avatar).
- C3 (G) Menu mobile fait main : focus resté sur `<body>`, `Escape` sans effet, pas de piège à focus.
- C4 (G) Recherche seulement au clic sur « Rechercher » (Étudiants, Enseignants/Personnel, Frais, Journal).
- C5 (F) Filtre Classe : les classes 2027-2028 passent avant celles de 2026-2027.
- C6 (F) Nom de l'université tronqué dans la barre latérale.

### D. Contraste et focus (ratios mesurés sur blanc)
- D1 (G) `--warning` 2,97:1 (2,69:1 sur son fond teinté) ; `--success` 4,36:1 ; icône module Finance 2,97:1.
- D2 (G) Bordure des champs `--input` 1,43:1 (minimum 3:1 pour un contour de contrôle).
- D3 (G) Textes en `text-[11px]` majuscules grisées (en-têtes de tableaux, libellés).
- D4 (G) `MenuUtilisateur` et bouton du menu mobile : `focus:outline-none` sans anneau.
- D5 (F) Finance (36°) et Logistique (18°) : teintes trop proches.

### E. Mobile (375 px)
- E1 (B) Planning : 6 colonnes de 50 px, pas de vue jour.
- E2 (G) Tableaux en défilement horizontal (Frais : 342 px visibles sur 895 px).
- E3 (G) Cibles tactiles : actions de ligne 28×28 px, accès rapides 17 px de haut.
- E4 (G) Croix des toasts visible au survol seulement.

### F. Cohérence et textes
- F1 (G) « 26,9 % » sur le launchpad, « 26.9 % » dans le tableau de bord Finance.
- F2 (G) États de chargement disparates ; tableau de bord Finance bloqué sur « Chargement… » en cas d'erreur.
- F3 (G) Pluriels « (s) » : 13 occurrences.
- F4 (G) « comme dans Odoo » dans l'en-tête de la page Utilisateurs.
- F5 (G) Colonne Droits « Aucun » pour un superutilisateur.
- F6 (F) Alerte « dossiers en retard » qui répète l'indicateur au-dessus (tableau de bord Finance).
- F7 (F) Tuile Finance : libellé « des frais encaissés » au-dessus du chiffre.
- F8 (F) Bus : bouton « Statut » au libellé ambigu.
- F9 (F) Planning ouvert sur une semaine vide sans message.

### G. Connexion
- G1 (G) 6 commandes du carrousel avant le champ Identifiant dans l'ordre de tabulation.
- G2 (G) Bouton « Afficher » le mot de passe en `tabIndex=-1`.
- G3 (F) Message d'erreur de connexion en `text-xs`.

### H. Socle technique
- H1 (F) Inter chargée par `@import` CSS (bloquant) ; `@fontsource-variable/geist` installé, inutilisé.
- H2 (F) Couleurs `brand.primary` / `brand.secondary` inutilisées dans `tailwind.config.js`.
