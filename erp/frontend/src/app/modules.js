/**
 * Registre des modules de l'ERP (frontend).
 *
 * Même ordre et mêmes codes que core/droits.py côté serveur. Chaque phase
 * remplit le `menu` de son module ; un module au menu vide affiche une page
 * « disponible dans une prochaine version ».
 *
 * couleur : teinte d'accent du module (triplet HSL, posé dans --module par ModuleShell).
 * menu : [{ chemin (relatif au module), libelle, icone, niveaux?, rapide? }]
 *        `niveaux` absent = visible pour tout niveau du module ;
 *        `rapide` = proposé dans les accès rapides du launchpad.
 */
import {
  AccountBalance, AccountBalanceWallet, AccountTree, AdminPanelSettings, Archive, AssignmentInd, BookOpen, CalendarDays, CoPresent,
  Commute, Contacts, Contract, Dashboard, DirectionsBus, Diversity3, EditNote, EventAvailable, FolderOpen, Gavel, GraduationCap,
  Grading, Groups, HistoryLog, Home, IdBadge, LocalShipping, MoneyRange, Paid, Payments, PersonPinCircle, ReceiptLong, Route,
  School, Settings, SupervisorAccount, Tag, Upgrade, UserCircle, WorkHistory,
} from '@/components/ui/icons';

export const REGISTRE = [
  {
    code: 'scolarite',
    couleur: '221 65% 42%',
    libelle: 'Scolarité',
    icone: GraduationCap,
    chemin: '/scolarite',
    menu: [
      { chemin: 'etudiants', libelle: 'Étudiants', icone: Groups },
      { chemin: 'saisie', libelle: 'Saisie des notes', icone: EditNote, niveaux: ['faculte'], rapide: true },
      { chemin: 'deliberation', libelle: 'Délibérations', icone: Gavel, niveaux: ['faculte'] },
      { chemin: 'promotion', libelle: 'Promotion et orientation', icone: Upgrade, niveaux: ['faculte'] },
      { chemin: 'vacations', libelle: 'Vacations', icone: WorkHistory, niveaux: ['faculte'] },
      { chemin: 'archives', libelle: 'Archives', icone: Archive, niveaux: ['faculte'] },
    ],
  },
  {
    code: 'edt',
    couleur: '190 70% 32%',
    libelle: 'Emploi du temps',
    icone: CalendarDays,
    chemin: '/edt',
    menu: [
      // Libellés = titres des pages, dits par leur contenu : la grille des classes, le suivi (publication,
      // conflits), la répartition des heures entre enseignants.
      { chemin: 'planning', libelle: 'Planning des classes', icone: CalendarDays },
      { chemin: 'seances', libelle: 'Suivi des séances', icone: EventAvailable, rapide: true },
      { chemin: 'enseignements', libelle: 'Répartition des cours', icone: AssignmentInd },
      { chemin: 'referents', libelle: 'Référents de classes', icone: SupervisorAccount, niveaux: ['responsable', 'perimetre', 'utilisateur'] },
    ],
  },
  {
    code: 'rh',
    couleur: '262 55% 48%',
    libelle: 'Ressources humaines',
    icone: IdBadge,
    chemin: '/rh',
    menu: [
      { chemin: 'tableau-de-bord', libelle: 'Tableau de bord', icone: Dashboard },
      { chemin: 'enseignants', libelle: 'Enseignants', icone: CoPresent },
      { chemin: 'personnel', libelle: 'Personnel', icone: IdBadge },
      { chemin: 'contrats', libelle: 'Contrats', icone: Contract },
      { chemin: 'vacations', libelle: 'Vacations', icone: WorkHistory, rapide: true },
    ],
  },
  {
    code: 'finance',
    couleur: '36 70% 32%',
    libelle: 'Finance',
    icone: AccountBalance,
    chemin: '/finance',
    menu: [
      { chemin: 'tableau-de-bord', libelle: 'Tableau de bord', icone: Dashboard },
      { chemin: 'frais', libelle: 'Frais étudiants', icone: MoneyRange, rapide: true },
      { chemin: 'paie-enseignants', libelle: 'Paie des enseignants', icone: Payments },
      { chemin: 'paie-personnel', libelle: 'Paie du personnel', icone: AccountBalanceWallet },
      { chemin: 'journal', libelle: 'Journal', icone: ReceiptLong },
      { chemin: 'transports', libelle: 'Transports', icone: Commute },
    ],
  },
  {
    code: 'logistique',
    couleur: '16 70% 40%',
    libelle: 'Logistique',
    icone: LocalShipping,
    chemin: '/logistique',
    menu: [
      { chemin: 'tableau-de-bord', libelle: 'Tableau de bord', icone: Dashboard },
      { chemin: 'bus', libelle: 'Bus', icone: DirectionsBus },
      { chemin: 'trajets', libelle: 'Trajets', icone: Route },
      { chemin: 'affectations', libelle: 'Affectations', icone: PersonPinCircle, rapide: true },
      { chemin: 'couts', libelle: 'Coûts', icone: Paid },
    ],
  },
  {
    code: 'parametres',
    couleur: '215 16% 42%',
    libelle: 'Paramètres',
    icone: Settings,
    chemin: '/parametres',
    menu: [
      { chemin: 'referentiel', libelle: 'Référentiel', icone: AccountTree },
      { chemin: 'classes', libelle: 'Classes', icone: Diversity3 },
      { chemin: 'enseignement', libelle: 'Enseignements', icone: BookOpen },
      { chemin: 'personnes', libelle: 'Personnes', icone: Contacts },
      { chemin: 'utilisateurs', libelle: 'Utilisateurs et droits', icone: AdminPanelSettings, rapide: true },
      { chemin: 'tarifs', libelle: 'Tarifs', icone: Tag },
      { chemin: 'etablissement', libelle: 'Établissement', icone: School },
      { chemin: 'audit', libelle: 'Journal d’audit', icone: HistoryLog },
    ],
  },
];

export const moduleParCode = (code) => REGISTRE.find((m) => m.code === code);

/** Un chef de département (niveau « perimetre » sans « responsable ») conçoit les emplois du temps
 *  des classes de son département : le module porte ce nom pour lui plutôt que « Emploi du temps ». */
export const LIBELLE_EDT_CHEF = 'Emplois du temps des classes';

export function moduleVu(module, niveaux = []) {
  if (module?.code === 'edt' && niveaux.includes('perimetre') && !niveaux.includes('responsable')) {
    return { ...module, libelle: LIBELLE_EDT_CHEF };
  }
  return module;
}

/** Modules du registre auxquels l'utilisateur a droit, dans l'ordre du registre. */
export function modulesVisibles(moi) {
  const autorises = new Set((moi?.modules ?? []).map((m) => m.code));
  return REGISTRE.filter((m) => autorises.has(m.code));
}

/** Vrai quand la personne n'a que son espace personnel (étudiant ou enseignant, aucun module). */
export function espacePersonnelSeul(moi) {
  const roles = moi?.roles ?? [];
  return modulesVisibles(moi).length === 0 && (roles.includes('etudiant') || roles.includes('enseignant'));
}

/** Entrées de menu visibles pour les niveaux de l'utilisateur dans ce module. */
export function menuVisible(module, niveaux = []) {
  return (module?.menu ?? []).filter(
    (item) => !item.niveaux || item.niveaux.some((n) => niveaux.includes(n)),
  );
}

/** Style à poser sur un conteneur pour que `bg-module`, `text-module`… prennent la couleur du module. */
/** Variables CSS d'un module : sa couleur d'accent et, pour « Mon espace », sa toile de fond. */
export function styleModule(module) {
  if (!module?.couleur) return undefined;
  return module.canvas ? { '--module': module.couleur, '--canvas': module.canvas } : { '--module': module.couleur };
}

/** Couleur d'accent de « Mon espace » : le vert UCCB. */
export const COULEUR_MON_ESPACE = '147.6 83.4% 30%';

/** Toile vert sauge très clair de « Mon espace » ; les autres modules gardent la toile commune.
 *  Passe par le jeton --canvas-sauge pour suivre le mode sombre (une valeur en dur, posée en
 *  style sur le conteneur, masquait la toile sombre de .dark). */
export const CANVAS_MON_ESPACE = 'var(--canvas-sauge)';

// ── Mon espace et navigation entre espaces ─────────────────────────────

/** Menus de « Mon espace » (les pages sont rattachées dans MoiShell). Libellés = titres des pages. */
// « Mon emploi du temps » : se distingue du module « Emploi du temps » qu'un chef ou un référent voit juste dessous.
export const MENU_MOI_ENSEIGNANT = [
  { chemin: 'accueil', libelle: 'Vue d’ensemble', icone: Home },
  { chemin: 'planning', libelle: 'Mon emploi du temps', icone: CalendarDays },
  { chemin: 'enseignements', libelle: 'Cours et avancement', icone: BookOpen },
  { chemin: 'documents', libelle: 'Supports de cours', icone: FolderOpen },
];
export const MENU_MOI_ETUDIANT = [
  { chemin: 'accueil', libelle: 'Vue d’ensemble', icone: Home },
  { chemin: 'planning', libelle: 'Emploi du temps', icone: CalendarDays },
  { chemin: 'notes', libelle: 'Notes et résultats', icone: Grading },
  { chemin: 'frais', libelle: 'Frais de scolarité', icone: MoneyRange },
  { chemin: 'enseignants', libelle: 'Enseignants', icone: CoPresent },
];

/** Menu de « Mon espace » selon les rôles : enseignant d'abord (un enseignant-étudiant voit son métier). */
export function menuMonEspace(roles = []) {
  if (roles.includes('enseignant')) return MENU_MOI_ENSEIGNANT;
  if (roles.includes('etudiant')) return MENU_MOI_ETUDIANT;
  return [];
}

/** « Mon espace » vu comme un module (même layout, même barre latérale). */
export function moduleMonEspace(roles = []) {
  return { code: 'moi', libelle: 'Mon espace', chemin: '/moi', menu: menuMonEspace(roles), icone: UserCircle,
    couleur: COULEUR_MON_ESPACE, canvas: CANVAS_MON_ESPACE };
}

/** Espaces de la personne, dans l'ordre de la barre latérale : « Mon espace » puis ses modules,
 *  chacun avec les seules entrées de menu que ses droits lui ouvrent. */
export function espacesAccessibles(moi) {
  const roles = moi?.roles ?? [];
  const niveaux = (code) => moi?.modules?.find((m) => m.code === code)?.niveaux ?? [];
  const moiEspace = moduleMonEspace(roles);
  return [
    ...(moiEspace.menu.length ? [{ ...moiEspace, items: moiEspace.menu }] : []),
    ...modulesVisibles(moi).map((m) => ({ ...moduleVu(m, niveaux(m.code)), items: menuVisible(m, niveaux(m.code)) })),
  ];
}

/** Jusqu'à ce nombre d'espaces, pas d'écran des modules : on entre dans le premier, et la barre
 *  latérale montre tous les menus à la suite (chef de département : Mon espace + Emploi du temps). */
export const SEUIL_NAVIGATION_DIRECTE = 3;

export const navigationDirecte = (moi) => espacesAccessibles(moi).length <= SEUIL_NAVIGATION_DIRECTE;
