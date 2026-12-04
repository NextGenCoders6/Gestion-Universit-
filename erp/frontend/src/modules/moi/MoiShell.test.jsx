import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import useAuthStore from '@/store/authStore';
import { routesMoi } from './routes';

vi.mock('./api', () => ({
  monPlanning: vi.fn(() => Promise.resolve([])),
  mesEnseignements: vi.fn(() => Promise.resolve([])),
  mesDocuments: vi.fn(() => Promise.resolve([])),
  mesNotes: vi.fn(() => Promise.resolve({ matricule: 'M', inscriptions: [] })),
  monPlanningEtudiant: vi.fn(() => Promise.resolve([])),
  mesEnseignants: vi.fn(() => Promise.resolve([])),
  mesFrais: vi.fn(() => Promise.resolve([])),
}));
vi.mock('@/modules/edt/components/PlanningGrid', () => ({ default: () => <div>grille</div> }));

function connecter(roles, modules = []) {
  useAuthStore.getState().setAuth({
    accessToken: 'a', refreshToken: 'r', user: { id: 1, username: 'u', nom_complet: 'U', roles, modules },
  });
}

function rendre(chemin = '/moi') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[chemin]}>
        <Routes><Route path="/moi/*" element={routesMoi()} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Mon espace', () => {
  beforeEach(() => useAuthStore.getState().clearAuth());

  it('un enseignant voit planning, enseignements et documents', async () => {
    connecter(['enseignant']);
    rendre('/moi/planning');
    expect(await screen.findByText('grille')).toBeInTheDocument();
    for (const nom of ['Mon emploi du temps', 'Cours et avancement', 'Supports de cours']) {
      expect(screen.getAllByRole('link', { name: nom }).length).toBeGreaterThan(0);
    }
  });

  it('un étudiant voit ses notes, son planning et ses enseignants', async () => {
    connecter(['etudiant']);
    rendre('/moi/notes');
    expect((await screen.findAllByRole('heading', { name: 'Notes et résultats' })).length).toBeGreaterThan(0);
    for (const nom of ['Notes et résultats', 'Emploi du temps', 'Enseignants', 'Frais de scolarité']) {
      expect(screen.getAllByRole('link', { name: nom }).length).toBeGreaterThan(0);
    }
    expect(screen.queryByRole('link', { name: 'Supports de cours' })).not.toBeInTheDocument();
  });

  it('sans rôle : message d’attente', async () => {
    connecter([]);
    rendre('/moi');
    expect(await screen.findByText(/Aucun espace personnel/)).toBeInTheDocument();
  });

  it('masque « Tous les modules » sans autre module', async () => {
    connecter(['etudiant']);
    rendre('/moi/notes');
    expect((await screen.findAllByRole('heading', { name: 'Notes et résultats' })).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'Tous les modules' })).not.toBeInTheDocument();
  });

  it('enseignant avec un module (chef de département) : les deux menus à la suite, sans « Tous les modules »', async () => {
    connecter(['enseignant'], [{ code: 'edt', libelle: 'Emploi du temps', niveaux: ['utilisateur'] }]);
    rendre('/moi/planning');
    expect(await screen.findByText('grille')).toBeInTheDocument();
    const nav = screen.getAllByRole('navigation', { name: 'Navigation' })[0];
    const moi = within(nav).getByRole('region', { name: 'Mon espace' });
    const edt = within(nav).getByRole('region', { name: 'Emploi du temps' });
    expect(within(moi).getByRole('link', { name: 'Cours et avancement' })).toHaveAttribute('href', '/moi/enseignements');
    expect(within(edt).getByRole('link', { name: 'Planning des classes' })).toHaveAttribute('href', '/edt/planning');
    expect(screen.queryByRole('link', { name: 'Tous les modules' })).not.toBeInTheDocument();
  });

  it('beaucoup d’espaces : les autres sections repliées, sans lien vers un écran des modules', async () => {
    const user = userEvent.setup();
    connecter(['enseignant'], ['edt', 'rh', 'finance'].map((code) => ({ code, libelle: code, niveaux: ['utilisateur'] })));
    rendre('/moi/planning');
    expect(await screen.findByText('grille')).toBeInTheDocument();
    const nav = screen.getAllByRole('navigation', { name: 'Navigation' })[0];
    const bouton = within(nav).getByRole('button', { name: 'Finance' });
    expect(bouton).toHaveAttribute('aria-expanded', 'false');
    await user.click(bouton);
    expect(within(nav).getByRole('link', { name: 'Frais étudiants' })).toHaveAttribute('href', '/finance/frais');
    expect(screen.queryByRole('link', { name: 'Tous les modules' })).not.toBeInTheDocument();
  });

  it('ouvre l’accueil par défaut pour un étudiant', async () => {
    connecter(['etudiant']);
    rendre('/moi');
    expect(await screen.findByRole('heading', { name: /^Semaine du / })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Vue d’ensemble' }).length).toBeGreaterThan(0);
    expect(screen.getByText('Dernière moyenne')).toBeInTheDocument();
  });

  it('ouvre l’accueil par défaut pour un enseignant', async () => {
    connecter(['enseignant']);
    rendre('/moi');
    expect(await screen.findByRole('heading', { name: /^Semaine du / })).toBeInTheDocument();
    expect(screen.getByText('Documents déposés')).toBeInTheDocument();
  });
});
