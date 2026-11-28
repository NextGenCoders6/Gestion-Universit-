import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lireLanceur } from '@/api/lanceur';
import useAuthStore from '@/store/authStore';
import Lanceur from './Lanceur';

vi.mock('@/api/lanceur', () => ({ lireLanceur: vi.fn() }));

const FINANCE = { module: 'finance', valeur: 26.9, unite: '%', libelle: 'frais encaissés', detail: '24 dossiers en retard', ton: 'alerte' };
const RH = { module: 'rh', valeur: 0, unite: '', libelle: 'contrats à échéance', detail: 'Aucune vacation à confirmer', ton: 'normal' };

function connecter(modules, roles = []) {
  useAuthStore.getState().setAuth({
    accessToken: 'a', refreshToken: 'r',
    user: { id: 1, username: 'u', nom_complet: 'NGOMA Paul', modules, roles },
  });
}

const rendre = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<Lanceur />} />
        <Route path="/moi" element={<p>Page Mon espace</p>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

const modulesFinanceRh = [
  { code: 'rh', libelle: 'Ressources humaines', niveaux: ['responsable'] },
  { code: 'finance', libelle: 'Finance', niveaux: ['utilisateur'] },
];

describe('Lanceur', () => {
  beforeEach(() => {
    useAuthStore.getState().clearAuth();
    lireLanceur.mockResolvedValue([FINANCE, RH]);
  });
  afterEach(() => vi.clearAllMocks());

  it('affiche une tuile par module autorisé, avec chiffre, unité et détail', async () => {
    connecter(modulesFinanceRh);
    rendre();
    const finance = screen.getByRole('link', { name: /Finance/ });
    expect(finance).toHaveAttribute('href', '/finance');
    expect(await within(finance).findByText('26,9')).toBeInTheDocument();
    expect(within(finance).getByText('%')).toBeInTheDocument();
    expect(within(finance).getByText('frais encaissés')).toBeInTheDocument();
    expect(within(finance).getByText('24 dossiers en retard')).toBeInTheDocument();
    expect(within(screen.getByRole('link', { name: /Ressources humaines/ })).getByText('0')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Logistique/ })).not.toBeInTheDocument();
    expect(screen.getByText('NGOMA Paul')).toBeInTheDocument();
  });

  it('ton alerte en couleur d’avertissement foncée (contraste AA sur blanc)', async () => {
    connecter(modulesFinanceRh);
    rendre();
    expect(await screen.findByText('26,9')).toHaveClass('text-warning');
    const finance = screen.getByRole('link', { name: /^Finance/ });
    expect(within(finance).getByText('24 dossiers en retard')).toHaveClass('text-warning');
    expect(screen.getByText('0')).not.toHaveClass('text-warning');
  });

  it('alerte signalée par une icône, pas seulement par la couleur', async () => {
    connecter(modulesFinanceRh);
    rendre();
    const finance = screen.getByRole('link', { name: /Finance/ });
    const detail = await within(finance).findByText('24 dossiers en retard');
    expect(detail.parentElement.querySelector('svg[aria-hidden]')).not.toBeNull();
    const rh = screen.getByRole('link', { name: /Ressources humaines/ });
    expect(within(rh).getByText('Aucune vacation à confirmer').parentElement.querySelector('svg')).toBeNull();
  });

  it('chiffre suivi de ce qu’il compte, titres de groupe en casse de phrase', async () => {
    connecter(modulesFinanceRh);
    rendre();
    const chiffre = await screen.findByText('26,9');
    expect(chiffre).toHaveClass('chiffre-tuile');
    const libelle = screen.getByText('frais encaissés');
    expect(chiffre.compareDocumentPosition(libelle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const titre of ['Modules', 'Accès rapides']) {
      expect(screen.getByRole('heading', { name: titre })).not.toHaveClass('uppercase');
    }
  });

  it('erreur du serveur : tuile sans chiffre, lien actif', async () => {
    lireLanceur.mockRejectedValue(new Error('500'));
    connecter(modulesFinanceRh);
    rendre();
    const finance = screen.getByRole('link', { name: /Finance/ });
    expect(await within(finance).findByText('—')).toBeInTheDocument();
    expect(finance).toHaveAttribute('href', '/finance');
  });

  it('valeur nulle : tuile sans chiffre', async () => {
    lireLanceur.mockResolvedValue([{ ...FINANCE, valeur: null, detail: 'Aucun frais attendu', ton: 'normal' }]);
    connecter([modulesFinanceRh[1]]);
    rendre();
    expect(await screen.findByText('Aucun frais attendu')).toBeInTheDocument();
    expect(within(screen.getByRole('link', { name: /Finance/ })).getByText('—')).toBeInTheDocument();
  });

  it('accès rapides filtrés par niveau', () => {
    connecter([{ code: 'scolarite', libelle: 'Scolarité', niveaux: ['secretariat'] }, modulesFinanceRh[1]]);
    rendre();
    const rapides = screen.getByRole('navigation', { name: 'Accès rapides' });
    expect(within(rapides).getByRole('link', { name: 'Frais étudiants' })).toHaveAttribute('href', '/finance/frais');
    expect(within(rapides).queryByRole('link', { name: 'Saisie des notes' })).not.toBeInTheDocument();
  });

  it('accès rapides en puces avec icône, sans séparateurs', () => {
    connecter(modulesFinanceRh);
    rendre();
    const rapides = screen.getByRole('navigation', { name: 'Accès rapides' });
    const lien = within(rapides).getByRole('link', { name: 'Frais étudiants' });
    expect(lien).toHaveClass('rounded-full', 'border');
    expect(lien.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(within(rapides).queryByText('·')).not.toBeInTheDocument();
  });

  it('les tuiles occupent toute la largeur disponible', () => {
    connecter(modulesFinanceRh);
    rendre();
    const grille = screen.getByRole('link', { name: /Finance/ }).parentElement;
    expect(grille.className).toContain('minmax(14rem,1fr)');
  });

  it('tuile Mon espace pour un enseignant chef de département', () => {
    connecter([{ code: 'edt', libelle: 'Emploi du temps', niveaux: ['perimetre'] }], ['enseignant', 'chef_departement']);
    rendre();
    expect(screen.getByRole('link', { name: /Mon espace/ })).toHaveAttribute('href', '/moi');
    expect(screen.getByRole('link', { name: /Emploi du temps/ })).toHaveAttribute('href', '/edt');
  });

  it('salutation au nom, sans bandeau ni descriptions de modules', () => {
    connecter(modulesFinanceRh);
    rendre();
    expect(screen.getByRole('heading', { level: 1, name: /(Bonjour|Bonsoir), NGOMA Paul/ })).toBeInTheDocument();
    expect(screen.queryByText(/Frais de scolarité, paie et journal/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Choisissez un module/)).not.toBeInTheDocument();
  });

  it('« À traiter » reprend les tuiles en alerte et mène au module', async () => {
    connecter(modulesFinanceRh);
    rendre();
    const section = (await screen.findByRole('heading', { name: 'À traiter' })).closest('section');
    const lien = within(section).getByRole('link', { name: /24 dossiers en retard/ });
    expect(lien).toHaveAttribute('href', '/finance');
    expect(within(section).queryByText('Aucune vacation à confirmer')).not.toBeInTheDocument();
  });

  it('sans alerte, pas de section « À traiter »', async () => {
    lireLanceur.mockResolvedValue([RH]);
    connecter(modulesFinanceRh);
    rendre();
    expect(await screen.findByText('Aucune vacation à confirmer')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'À traiter' })).not.toBeInTheDocument();
  });

  it('affiche un état vide sans module', () => {
    connecter([]);
    rendre();
    expect(screen.getByText(/Aucun module ne vous est attribué/)).toBeInTheDocument();
  });

  it('redirige vers /moi un étudiant sans module', () => {
    connecter([], ['etudiant']);
    rendre();
    expect(screen.getByText('Page Mon espace')).toBeInTheDocument();
  });
});
