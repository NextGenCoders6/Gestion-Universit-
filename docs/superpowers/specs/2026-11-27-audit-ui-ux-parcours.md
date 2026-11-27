# Audit UI/UX par parcours — constats et corrections

Date : 2026-11-27. Branche : `amelioration/ui-ux-2026-11-27`.

Méthode : `npm run audit-ui` (Playwright + axe) sur une base jetable remplie par
`seed_complet` : pages publiques, 20 profils, 2 comptes refusés. Chaque écran est
capturé en bureau (1440 px), sombre (classe `.dark`) et mobile (375 px), puis chaque
onglet, menu et dialogue non destructif est ouvert. Les captures ont été relues une à
une ; le rapport `rapport.json` de chaque profil donne les relevés axe, console, réseau,
débordement, cibles et textes tronqués.

Captures de référence (avant) : `erp/frontend/audit-ui/resultats/2026-11-27T14-04-54/`
(abrégé `AVANT/` ci-dessous). Re-audit (après) : `erp/frontend/audit-ui/resultats/apres-2026-11-27/`
(abrégé `APRES/`), voir la section « Re-audit ».

Cinq profils (scolarite_secretariat, scolarite_faculte_fse, rh_responsable, rh_utilisateur,
employe) ont échoué au premier passage : connexion bloquée sur « Connexion… » au-delà de
15 s, la machine étant saturée par une suite de tests lancée en parallèle. Ils ont été
repassés seuls, sur le code d'origine, dans le même dossier.

Audit précédent (`2026-11-25-audit-ui-ux.md`) : ses constats A à H sont corrigés
(commits `aa16aea` à `cb41d80`), sauf F2 (« Chargement… » sans fin en cas d'erreur),
encore présent sur quelques écrans (voir P2-10).

## Écrans parcourus

| Profil | Écrans | Captures | Interactions |
|---|---|---|---|
| public | 3 (connexion, mot de passe oublié, activation) | 10 | — |
| etudiant_suspendu, ancien_agent | 1 chacun (refus de connexion) | 2 chacun | — |
| admin | 38 | 224 | 122 |
| parametres | 9 | 60 | 33 |
| scolarite_secretariat | 3 | 15 | 8 |
| scolarite_faculte | 7 | 32 | 12 |
| scolarite_faculte_fse | 7 | 32 | 12 |
| edt_responsable | 5 | 25 | 13 |
| edt_utilisateur | 5 | 21 | 9 |
| rh_responsable | 8 | 43 | 18 |
| rh_utilisateur | 8 | 37 | 12 |
| finance_responsable | 8 | 40 | 24 |
| finance_utilisateur | 8 | 34 | 18 |
| logistique_responsable | 6 | 43 | 24 |
| logistique_utilisateur | 6 | 27 | 8 |
| chef | 9 | 40 | 18 |
| referent | 9 | 40 | 18 |
| enseignant | 4 | 18 | 7 |
| enseignant_fse | 9 | 40 | 18 |
| etudiant | 5 | 22 | 9 |
| multi_modules | 20 | 90 | 36 |
| employe | 1 (lanceur vide) | 4 | 1 |

## Constats

P1 = bloque ou trompe l'utilisateur, illisible, inaccessible ; P2 = incohérence nette ou
gêne ; P3 = finition.

| Prio | Profil(s) | Écran / état | Constat | Capture | Correctif proposé | Statut |
|---|---|---|---|---|---|---|
| P1-1 | tous les profils connectés | barre du haut, bouton du compte | Nom accessible « Menu du compte » différent du texte visible (nom, profil) : WCAG 2.5.3 (axe `label-content-name-mismatch`, sur tous les écrans) | `AVANT/etudiant/moi-notes__bureau.png` | Retirer l'`aria-label`, garder le texte visible et ajouter « Menu du compte » en `sr-only` ; avatar `aria-hidden` | corrigé |
| P1-2 | profils avec un module | barre latérale, « Tous les modules » | `aria-label="Retour aux modules"` différent du libellé visible (2.5.3) | `AVANT/admin/scolarite__bureau.png` | Retirer l'`aria-label` | corrigé |
| P1-3 | edt_*, chef, referent, enseignant*, etudiant, admin | Planning, Mon planning : cartes de séance | Badge du type (CM/TD/TP) en 10 px sur fond teinté deux fois : 4,0:1 ; heure et enseignant en `muted-foreground` sur fond teinté (axe : 4 à 16 nœuds par écran) | `AVANT/etudiant/moi-planning__bureau.png` | Badge sur fond carte avec liseré, textes secondaires en `foreground/75–80` | corrigé |
| P1-4 | public | /login | Pas de repère `main` (axe `landmark-one-main`) : la page n'a pas de région principale pour les lecteurs d'écran | `AVANT/public/login__bureau.png` | Conteneur formulaire + carrousel en `<main>` | corrigé |
| P2-1 | tous | onglets (Référentiel, Enseignements, Vacations, Affectations) | Onglets inactifs `foreground/60` sur `muted` : 4,39:1 ; onglets serrés (32 px, 6 px de marge) | `AVANT/admin/parametres__bureau.png` | `muted-foreground` (4,9:1), liste 36 px, marges 10 px, dans `components/ui/tabs.jsx` | corrigé |
| P2-2 | rh, scolarite, logistique | Vacations, Affectations | Onglets-filtres sans panneau : `aria-controls` vers un id absent (axe `aria-valid-attr-value`) | `AVANT/admin/rh-vacations__bureau.png` | Contenu dans `TabsContent value={onglet}` | corrigé |
| P2-3 | finance, logistique, tous | tableaux de bord, alertes ambre, pastilles « ambre » | `--warning` sur fond teinté posé sur la toile : 4,30:1 (4,01:1 au survol) | `AVANT/admin/finance__bureau.png` | `--warning` à 29 % de clarté (4,98:1 / 4,64:1) | corrigé |
| P2-4 | tous | listes de personnes (Étudiants, Frais, Enseignants…) | Avatar à initiales, teinte 173 : 4,49:1 | `AVANT/admin/scolarite__bureau.png` | Texte des initiales à 27 % de clarté | corrigé |
| P2-5 | edt, chef, referent, enseignant*, etudiant | Planning, Mon planning | Avertissement React `flushSync was called from inside a lifecycle method` (15 par affichage du planning, en développement) | console de `AVANT/*/rapport.json` | Tenté : datesSet reporté en micro-tâche, options et rappels de FullCalendar rendus stables (moins de rendus). L'avertissement reste : il vient de l'adaptateur `@fullcalendar/react` 6.1.22 (`flushSync` dans son abonnement au rendu personnalisé). Suivre une version corrigée de FullCalendar | restant |
| P2-6 | edt, chef, referent, enseignant*, etudiant | Planning : pastille « 30h de cours » | `primary` sur `primary/10` posé sur la toile : 4,44:1 ; « 30h » sans espace | `AVANT/admin/edt__bureau.png` | `bg-accent text-accent-foreground`, « 30 h » avec espace insécable | corrigé |
| P2-7 | tous | Lanceur et Mon espace en sombre | `--canvas` sauge posé en style sur le conteneur : il masque la toile sombre, les titres clairs deviennent invisibles (« Modules », « Mon planning ») | `AVANT/admin/lanceur__sombre.png`, `AVANT/etudiant/moi-planning__sombre.png` | Jeton `--canvas-sauge` redéfini dans `.dark` | corrigé |
| P2-8 | tous | tableaux faits main (Paie, Journal, Transports, Tarifs, Affectations, Vacations, Promotion, Séances) | En-tête de colonne vide (actions, sélection) : axe `empty-table-header` | `AVANT/admin/finance-journal__bureau.png` | Libellé `sr-only` (« Actions », « Sélection ») ; `DataTable` : `libelleMasque` | corrigé |
| P2-9 | admin, edt, enseignant*, chef, referent, logistique | Enseignements (EDT), Bus, Mes enseignements, Mes enseignants, fiche étudiant | Titres `h3` directement sous le `h1` (axe `heading-order`) ; titres de carte hors échelle (`font-semibold` brut) | `AVANT/chef/moi-enseignements__bureau.png` | `h2.titre-carte`, `h2.titre-section` | corrigé |
| P2-10 | admin, finance, rh, scolarite, logistique | Fiche étudiant, dossier de frais, fiche RH, Coûts, Vacations | « Chargement… » écrit à la main ; Coûts reste sur « Chargement… » pour toujours en cas d'erreur ; pas de « Réessayer » | — (état d'erreur non capturé) | `EtatRequete` | corrigé |
| P2-11 | admin, parametres | Référentiel : Années, Périodes | Dates ISO brutes (« 2027-10-01 »), statut en texte nu, « Oui » isolé dans « En cours » | `AVANT/admin/parametres__bureau.png` | `dateCourte` (jj/mm/aaaa), `Pastille` vert/gris/bleu | corrigé |
| P2-12 | finance, etudiant, logistique | Dossier de frais, Mes frais, Paie, Coûts, Tarifs | Mois en ISO (« 2026-10 », « Salaire 2026-11 ») | `AVANT/finance_responsable/finance-frais-detail__bureau.png`, `AVANT/etudiant/moi-frais__mobile.png` | `moisFr` (« octobre 2026 ») | corrigé |
| P2-13 | finance, rh, scolarite, logistique, parametres | tableaux faits main en mobile 375 px | Colonnes écrasées : un mot par ligne, montants coupés, Statut et actions hors champ | `AVANT/finance_responsable/finance-paie-enseignants__mobile.png` | `min-w-[40rem]` dans le conteneur `overflow-x-auto` (défilement franc). Le re-audit a montré un débordement de page : le `sr-only` des en-têtes (position absolue) sortait du conteneur ; en-têtes passés en `relative` | corrigé |
| P2-14 | finance, etudiant | Échéancier (dossier de frais, Mes frais) | Montants centrés, en-têtes non alignés sur les valeurs ; montants coupés en mobile | `AVANT/etudiant/moi-frais__mobile.png` | Dates à gauche, montants à droite `nowrap`, défilement horizontal | corrigé |
| P2-15 | tous les formulaires et filtres | champs `Input` | Hauteur 32 px à côté des listes déroulantes et champs de recherche en 40 px (filtres Paie, Journal, dialogues de report) | `AVANT/finance_responsable/finance-paie-enseignants__bureau.png` | `Input` à 40 px par défaut (la grille de saisie des notes garde 32 px) | corrigé |
| P2-16 | etudiant_suspendu | /login, refus | « Motif : Dossier administratif incomplet (baccalauréat).. » : point doublé | `AVANT/etudiant_suspendu/login__refus.png` | `message_suspension` retire le point final du motif | corrigé |
| P2-17 | ancien_agent | /login, refus | Compte désactivé : « Identifiant ou mot de passe incorrect. » ; la personne croit à une faute de frappe et peut réinitialiser son mot de passe en vain | `AVANT/ancien_agent/login__refus.png` | **Décision produit** (dire « compte désactivé » révèle qu'il existe) | à décider |
| P2-18 | edt_*, chef, referent | Séances | Liste de plus de 100 séances sans pagination ni période par défaut (capture de 4 400 px) ; la colonne Actions est vide pour les séances passées | `AVANT/edt_responsable/edt-seances__bureau.png` | Paginer ou ouvrir sur la semaine en cours : **décision produit** | à décider |
| P2-19 | admin, edt | Planning, « Toutes » les classes | 3 séances simultanées le lundi : cartes de 50 px, titres coupés (« Algorith », « MBEMB/ ») | `AVANT/admin/edt__bureau.png` | Ouvrir le planning filtré sur une classe, ou empiler en liste au-delà de 2 séances : **décision produit** | à décider |
| P2-20 | tous | Mode sombre | Les variables `.dark` existent, mais aucun réglage ne l'active ; plusieurs contrastes sombres restent à reprendre (pastille rouge sur carte, liens couleur module) | `AVANT/*/__sombre.png` | Activer ou non le mode sombre : **décision produit** ; lien du tableau de bord RH passé en `primary` | partiel |
| P3-1 | tous | liens isolés : « Mot de passe oublié ? », « Retour à la connexion », « Tout voir », retours « Tous les … », fil d'Ariane | Cibles de 17 à 20 px de haut (< 24 px) | `AVANT/public/login__mobile.png` | `min-h-6` / `py-0.5` | corrigé |
| P3-2 | public | /login, /activation | Apostrophes droites (« l'université »), pas d'espace insécable avant « ? » | `AVANT/public/login__bureau.png` | ’ et `&nbsp;` | corrigé |
| P3-3 | edt | Planning | Créneau de 13 h 15 coloré par une variable inexistante (`--amber-600`, repli bleu) | `AVANT/admin/edt__bureau.png` | `--warning` | corrigé |
| P3-4 | etudiant, enseignant, chef | Accueil de Mon espace | Titre « Bonjour, … » hors échelle (26 px, noir) alors que les autres pages ont `.titre-page` | `AVANT/chef/moi__bureau.png` | `titre-page` | corrigé |
| P3-5 | tous | listes `DataTable` et tableaux faits main | En-têtes en majuscules espacées : la charte proscrit ce style au-dessus d'un contenu | `AVANT/admin/scolarite__bureau.png` | Casse de phrase, 12 px medium : à valider avec la charte (touche tous les écrans) | à décider |
| P3-6 | edt_* | Séances | Cases à cocher 16×16 px | `AVANT/edt_responsable/edt-seances__bureau.png` | Agrandir la zone cliquable (label de 24 px) | restant |
| P3-7 | admin, finance | Dossier de frais | Fil d'Ariane « Finance › Frais étudiants » et lien « Tous les dossiers » mènent au même endroit | `AVANT/finance_responsable/finance-frais-detail__bureau.png` | Garder l'un des deux | restant |
| P3-8 | admin | Lanceur, mobile | « Année en cours : 2026-2027 » coupe l'année sur deux lignes | `AVANT/admin/lanceur__mobile.png` | `whitespace-nowrap` sur l'année | restant |
| P3-9 | etudiant | Mes notes | Décision « AJOURNÉ » en majuscules, style différent des `Pastille` | `AVANT/etudiant/moi-notes__bureau.png` | `Pastille` rouge, casse de phrase (libellé venant de l'API) | restant |
| P3-10 | finance | Dossier soldé | « Encaisser un paiement » grisé sans explication | `AVANT/finance_responsable/finance-frais-detail__bureau.png` | Aide « Dossier soldé » | restant |
| P3-12 | scolarite, etudiant | fiche étudiant / Mes notes | « Pas encore délibéré » côté Scolarité, « En attente de délibération » côté étudiant | `AVANT/scolarite_secretariat/scolarite-etudiants-detail__bureau.png` | Un seul libellé : « En attente de délibération » | corrigé |
| P3-13 | employe | lanceur | Écran vide sans titre ni piste (« Aucun module… Contactez l’administrateur ») ; un employé n'a pas d'espace personnel | `AVANT/employe/lanceur__bureau.png` | **Décision produit** : espace personnel pour le personnel (bulletins, contrat) | à décider |
| P3-11 | edt_utilisateur | Enseignements | Zone défilante non focalisable au clavier (axe `scrollable-region-focusable`) | `AVANT/edt_utilisateur/edt-enseignements__bureau.png` | `tabIndex=0` + `role="region"` nommée | restant |

## Décisions produit à prendre

1. **Nom de l'université.** Le code dit partout « Université Catholique du Congo-Brazzaville »
   (texte masqué de la barre latérale, alternatives du logo, attestation PDF, page de
   vérification, fuseau `Africa/Brazzaville`), alors que la consigne d'audit parle de
   l'« Université Catholique du Congo de Bukavu ». Rien n'a été changé : à trancher.
2. **Compte désactivé** (P2-17) : message dédié ou message générique.
3. **Séances** (P2-18) : pagination ou semaine par défaut.
4. **Planning « Toutes les classes »** (P2-19) : filtre par défaut ou rendu en liste.
5. **Mode sombre** (P2-20) : l'activer (préférence système, bascule) ou retirer les variables.
6. **En-têtes de tableau** (P3-5) : majuscules espacées ou casse de phrase.
7. **Employé sans module** (P3-13) : lui ouvrir un espace personnel ou garder l'écran vide.

## Commits

| Commit | Lot |
|---|---|
| `defca9b` | docs(audit) : ce rapport |
| `acabf57` | fix(a11y) : noms accessibles, repère main, onglets, en-têtes de tableau, tableaux en mobile |
| `1cb99f2` | fix(theme) : contrastes AA (séances, avertissements, avatars), toile sauge en sombre |
| `529193d` | fix(ui) : échelle des titres, `EtatRequete`, dates et mois en français, champs à 40 px |
| `0845a64` | fix(auth) : point doublé du motif de suspension |
| `69a845d` | fix(ui) : `sr-only` des en-têtes contenu, options FullCalendar stables |

## Re-audit

Passage du 2026-11-27 au soir sur la branche corrigée, profils `public`, `admin`, `etudiant`,
`enseignant`, `chef`, `finance_responsable` (couvrent tous les modules et Mon espace) :
`APRES/`. La machine étant très chargée (graine en 5 min 24 s, au-delà du délai de 300 s
de `playwright.audit.config.js`), les serveurs ont été lancés à part sur une base remplie
par `seed_complet`, avec une copie de la configuration sans `webServer` ; `parcours.spec.js`
est inchangé.

| Mesure (6 profils) | Avant | Après |
|---|---|---|
| Nœuds axe en clair | 204 | 0 |
| Nœuds axe en sombre (`color-contrast`) | 171 | 3 |
| Dialogues avec violation axe | 9 | 0 |
| Écrans en débordement mobile | 0 | 0 (6 au premier re-passage, corrigés : P2-13) |
| Cibles < 24 px relevées en mobile | 44 | 25 (cases à cocher des séances, P3-6) |
| Erreurs ou avertissements console | 45 | 45 (P2-5, FullCalendar) |

Vérification ciblée après le dernier correctif (admin, 375 px) : débordement 0 px sur
Paie, Journal, Affectations, Vacations (Scolarité, RH).

Restent en sombre : 1 pastille rouge sur carte (fiche étudiant), 1 libellé de Mes notes ;
le mode sombre n'est pas activé dans l'application (P2-20).
