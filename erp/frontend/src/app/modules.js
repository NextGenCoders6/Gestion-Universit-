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
  ArrowRightCircle, BarChart3, BookOpen, CalendarDays, Clock, FileSpreadsheet, FileText, GraduationCap, Layers, List, MapPin,
  Pencil, School, SlidersHorizontal, Tag, UserCheck, Users,
} from '@/components/ui/icons';

export const REGISTRE = [
  {
    code: 'scolarite',
    couleur: '221 65% 42%',
    libelle: 'Scolarité',
    icone: GraduationCap,
    chemin: '/scolarite',
    menu: [
      { chemin: 'etudiants', libelle: 'Étudiants', icone: Users },
      { chemin: 'saisie', libelle: 'Saisie des notes', icone: Pencil, niveaux: ['faculte'], rapide: true },
      { chemin: 'deliberation', libelle: 'Délibérations', icone: FileSpreadsheet, niveaux: ['faculte'] },
      { chemin: 'promotion', libelle: 'Promotion et orientation', icone: ArrowRightCircle, niveaux: ['faculte'] },
      { chemin: 'vacations', libelle: 'Vacations', icone: Clock, niveaux: ['faculte'] },
    ],
  },
  {
    code: 'edt',
    couleur: '190 70% 32%',
    libelle: 'Emploi du temps',
    icone: CalendarDays,
    chemin: '/edt',
    menu: [
      { chemin: 'planning', libelle: 'Planning', icone: CalendarDays },
      { chemin: 'seances', libelle: 'Séances', icone: List, rapide: true },
      { chemin: 'enseignements', libelle: 'Enseignements', icone: BookOpen },
      { chemin: 'referents', libelle: 'Référents de classes', icone: UserCheck, niveaux: ['responsable', 'perimetre', 'utilisateur'] },
    ],
  },
  {
    code: 'rh',
    couleur: '262 55% 48%',
    libelle: 'Ressources humaines',
    icone: Users,
    chemin: '/rh',
    menu: [
      { chemin: 'tableau-de-bord', libelle: 'Tableau de bord', icone: BarChart3 },
      { chemin: 'enseignants', libelle: 'Enseignants', icone: GraduationCap },
      { chemin: 'personnel', libelle: 'Personnel', icone: Users },
      { chemin: 'contrats', libelle: 'Contrats', icone: FileText },
      { chemin: 'vacations', libelle: 'Vacations', icone: Clock, rapide: true },
    ],
  },
  {
    code: 'finance',
    couleur: '36 70% 32%',
    libelle: 'Finance',
    icone: BarChart3,
    chemin: '/finance',
    menu: [
      { chemin: 'tableau-de-bord', libelle: 'Tableau de bord', icone: BarChart3 },
      { chemin: 'frais', libelle: 'Frais étudiants', icone: GraduationCap, rapide: true },
      { chemin: 'paie-enseignants', libelle: 'Paie des enseignants', icone: BookOpen },
      { chemin: 'paie-personnel', libelle: 'Paie du personnel', icone: Users },
      { chemin: 'journal', libelle: 'Journal', icone: List },
      { chemin: 'transports', libelle: 'Transports', icone: MapPin },
    ],
  },
  {
    code: 'logistique',
    couleur: '16 70% 40%',
    libelle: 'Logistique',
    icone: MapPin,
    chemin: '/logistique',
    menu: [
      { chemin: 'tableau-de-bord', libelle: 'Tableau de bord', icone: BarChart3 },
      { chemin: 'bus', libelle: 'Bus', icone: MapPin },
      { chemin: 'trajets', libelle: 'Trajets', icone: List },
      { chemin: 'affectations', libelle: 'Affectations', icone: UserCheck, rapide: true },
      { chemin: 'couts', libelle: 'Coûts', icone: FileSpreadsheet },
    ],
  },
  {
    code: 'parametres',
    couleur: '215 16% 42%',
    libelle: 'Paramètres',
    icone: SlidersHorizontal,
    chemin: '/parametres',
    menu: [
      { chemin: 'referentiel', libelle: 'Référentiel', icone: Layers },
      { chemin: 'classes', libelle: 'Classes', icone: School },
      { chemin: 'enseignement', libelle: 'Enseignements', icone: BookOpen },
      { chemin: 'personnes', libelle: 'Personnes', icone: Users },
      { chemin: 'utilisateurs', libelle: 'Utilisateurs et droits', icone: UserCheck, rapide: true },
      { chemin: 'tarifs', libelle: 'Tarifs', icone: Tag },
      { chemin: 'etablissement', libelle: 'Établissement', icone: SlidersHorizontal },
      { chemin: 'audit', libelle: 'Journal d’audit', icone: FileText },
    ],
  },
];

export const moduleParCode = (code) => REGISTRE.find((m) => m.code === code);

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
