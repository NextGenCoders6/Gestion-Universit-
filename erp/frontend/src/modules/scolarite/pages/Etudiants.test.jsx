import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import Etudiants from './Etudiants';

vi.mock('../api');

const ETUDIANTS = [
  { id: 1, nom_complet: 'BAKALA Jonas', matricule: 'M1', classe_libelle: 'L1 MIP', statut: 'actif', a_un_compte: false },
  { id: 2, nom_complet: 'GANGA Paul', matricule: 'M2', classe_libelle: 'L2 INFO', statut: 'actif', a_un_compte: true },
];

describe('Scolarité — étudiants', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.listerClasses.mockResolvedValue([]);
    api.listerEtudiants.mockResolvedValue({ count: 2, results: ETUDIANTS });
  });

  it('état du compte en pastille : vert si activé, gris sinon', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><Etudiants /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText('Activé')).toHaveClass('text-success');
    expect(screen.getByText('Non activé')).toHaveClass('text-muted-foreground', 'bg-muted');
  });
});
