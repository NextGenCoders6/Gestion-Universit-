/** « Mon espace » : même layout qu'un module, menu selon les rôles de la personne. */
import { Navigate, Route, Routes } from 'react-router-dom';
import { UserCircle } from '@/components/ui/icons';
import ModuleShell from '@/app/ModuleShell';
import { moduleMonEspace } from '@/app/modules';
import Introuvable from '@/app/pages/Introuvable';
import useAuthStore, { aRole } from '@/store/authStore';
import AccueilEnseignant from './accueil/AccueilEnseignant';
import AccueilEtudiant from './accueil/AccueilEtudiant';
import MesDocuments from './pages/MesDocuments';
import MesEnseignants from './pages/MesEnseignants';
import MesEnseignements from './pages/MesEnseignements';
import MesFrais from './pages/MesFrais';
import MesNotes from './pages/MesNotes';
import MonPlanning from './pages/MonPlanning';
import MonPlanningEtudiant from './pages/MonPlanningEtudiant';

// Page de chaque entrée du menu (menus définis dans app/modules.js, partagés avec la barre latérale).
const PAGES_ENSEIGNANT = {
  accueil: <AccueilEnseignant />, planning: <MonPlanning />, enseignements: <MesEnseignements />, documents: <MesDocuments />,
};
const PAGES_ETUDIANT = {
  accueil: <AccueilEtudiant />, planning: <MonPlanningEtudiant />, notes: <MesNotes />, frais: <MesFrais />, enseignants: <MesEnseignants />,
};

function EnAttente() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <UserCircle className="size-10 text-muted-foreground" />
      <p className="max-w-md text-sm text-muted-foreground">
        Aucun espace personnel n’est associé à votre compte : il s’ouvre aux enseignants et aux étudiants.
      </p>
    </div>
  );
}

export default function MoiShell() {
  const enseignant = useAuthStore((s) => aRole(s, 'enseignant'));
  const etudiant = useAuthStore((s) => aRole(s, 'etudiant'));
  const roles = [enseignant && 'enseignant', etudiant && 'etudiant'].filter(Boolean);
  const module = moduleMonEspace(roles);
  const { menu } = module;
  const pages = enseignant ? PAGES_ENSEIGNANT : PAGES_ETUDIANT;
  return (
    <ModuleShell module={module}>
      <Routes>
        <Route index element={menu.length ? <Navigate to={menu[0].chemin} replace /> : <EnAttente />} />
        {menu.map((m) => <Route key={m.chemin} path={m.chemin} element={pages[m.chemin]} />)}
        <Route path="*" element={<Introuvable />} />
      </Routes>
    </ModuleShell>
  );
}

