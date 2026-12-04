import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { filtrerSeances } from '@/modules/edt/lib/filtresSeances';
import * as api from '../api';
import MonPlanningEtudiant from './MonPlanningEtudiant';

vi.mock('../api', () => ({ monPlanningEtudiant: vi.fn() }));

const seance = (id, jour, ec_code, ec_libelle, type_seance, enseignant_nom) => ({
  id, ec_code, ec_libelle, type_seance, enseignant_nom, classe_libelle: 'L1 MIP', statut: 'Confirmée',
  creneau_effectif: { jour, debut: '09:00', fin: '11:00' },
});
const SEANCES = [
  seance(1, '2026-11-23', 'ALGO1', 'Algorithmique 1', 'CM', 'MBEMBA Christelle'),
  seance(2, '2026-11-24', 'PROG1', 'Programmation 1', 'TD', 'NKOUNKOU Arsène'),
  seance(3, '2026-11-26', 'ALGO1', 'Algorithmique 1', 'TD', 'MBEMBA Christelle'),
];

function rendre() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><MonPlanningEtudiant /></MemoryRouter></QueryClientProvider>);
}

describe('filtrerSeances', () => {
  it('combine matière, type, enseignant et classe', () => {
    const vide = { ec: '', type: '', enseignant: '', classe: '' };
    expect(filtrerSeances(SEANCES, vide)).toHaveLength(3);
    expect(filtrerSeances(SEANCES, { ...vide, ec: 'ALGO1' }).map((s) => s.id)).toEqual([1, 3]);
    expect(filtrerSeances(SEANCES, { ...vide, ec: 'ALGO1', type: 'TD' }).map((s) => s.id)).toEqual([3]);
    expect(filtrerSeances(SEANCES, { ...vide, enseignant: 'NKOUNKOU Arsène' }).map((s) => s.id)).toEqual([2]);
    expect(filtrerSeances(undefined, vide)).toEqual([]);
  });
});

describe('Emploi du temps de l’étudiant', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 25, 8, 0));
    api.monPlanningEtudiant.mockResolvedValue(SEANCES);
  });
  afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

  it('filtre la liste par matière et type, puis efface', async () => {
    const user = userEvent.setup();
    rendre();
    expect(await screen.findAllByText('Algorithmique 1')).toHaveLength(2);
    await user.selectOptions(screen.getByLabelText('Matière'), 'ALGO1');
    expect(screen.queryByText('Programmation 1')).not.toBeInTheDocument();
    expect(screen.getByText(/4 h de cours/)).toHaveTextContent('2 séances, 4 h de cours');
    await user.selectOptions(screen.getByLabelText('Type'), 'CM');
    expect(screen.getAllByText('Algorithmique 1')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('1 séance sur 3');
    await user.click(screen.getByRole('button', { name: /Effacer les filtres/ }));
    expect(screen.getByText('Programmation 1')).toBeInTheDocument();
  });
});
