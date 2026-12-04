import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import useAuthStore from '@/store/authStore';
import * as api from '../api';
import Enseignements from './Enseignements';

vi.mock('../api');

const ligne = (ec, code, libelle, semestre, heures_max, affectations) => ({
  ec, classe: 1, ec_code: code, ec_libelle: libelle, classe_libelle: 'L1 ECO — 2026-2027', semestre,
  departement_libelle: 'Économie', heures_max, heures_effectuees: 2, heures_consommees: 4, affectations,
});
const LIGNES = [
  ligne(1, 'MICRO1', 'Microéconomie 1', 'S1', 48, [
    { id: 10, enseignant: 3, enseignant_nom: 'ONDONGO Fabrice', type_seance: null, heures_prevues: 30, heures_consommees: 2, hors_departement: false }]),
  ligne(2, 'MACRO1', 'Macroéconomie 1', 'S2', 48, []),
  ligne(3, 'STAT1', 'Statistique descriptive', 'S2', 36, [
    { id: 11, enseignant: 4, enseignant_nom: 'NGOMA Paul', type_seance: 'CM', heures_prevues: 36, heures_consommees: 0, hors_departement: true }]),
];

function rendre() {
  useAuthStore.getState().setAuth({
    accessToken: 'a', refreshToken: 'r',
    user: { id: 1, username: 'u', nom_complet: 'U', roles: [], modules: [{ code: 'edt', niveaux: ['perimetre'] }] },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><Enseignements /></MemoryRouter></QueryClientProvider>);
}

describe('EDT — Répartition des cours', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.anneeEnCours.mockResolvedValue({ id: 1, libelle: '2026-2027' });
    api.listerEnseignements.mockResolvedValue({ results: LIGNES });
    api.listerEnseignants.mockResolvedValue([]);
  });

  it('regroupe par classe et semestre, sans répéter l’année', async () => {
    rendre();
    const s1 = await screen.findByRole('region', { name: 'L1 ECO, S1' });
    expect(within(s1).getByText('Microéconomie 1')).toBeInTheDocument();
    expect(within(s1).getByText('30 h affectées sur 48 h')).toBeInTheDocument();
    const s2 = screen.getByRole('region', { name: 'L1 ECO, S2' });
    expect(within(s2).getByText('Aucun enseignant affecté')).toBeInTheDocument();
    expect(screen.queryByText(/2026-2027,/)).not.toBeInTheDocument();
  });

  it('onglets comptés : sans enseignant, heures à affecter', async () => {
    const user = userEvent.setup();
    rendre();
    await screen.findByText('Microéconomie 1');
    await user.click(screen.getByRole('radio', { name: /Sans enseignant\s*1/ }));
    expect(screen.getByText('Macroéconomie 1')).toBeInTheDocument();
    expect(screen.queryByText('Microéconomie 1')).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Heures à affecter\s*2/ }));
    expect(screen.getByText('Microéconomie 1')).toBeInTheDocument();
    expect(screen.queryByText('Statistique descriptive')).not.toBeInTheDocument();
  });
});
