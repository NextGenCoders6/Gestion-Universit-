import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import MesEnseignants from './MesEnseignants';
import MesNotes from './MesNotes';

vi.mock('../api', () => ({ mesNotes: vi.fn(), mesEnseignants: vi.fn() }));

const rendre = (ui) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>,
);

const NOTES = { matricule: 'M1', inscriptions: [{ inscription: 1, classe: 'L1 MIP — 2026-2027', resultats_masques: false, semestres: [
  { semestre: 'S1', deliberee: true, resultat: { moyenne: 6.98, decision: 'AJOURNÉ', credits_obtenus: 15, credits_totaux: 15, mention: 'NÉANT' },
    ues: [{ id: 1, code: 'UE-MIP-S1-1', libelle: 'Fondamentaux de l’informatique', moyenne_ue: 6.54,
      ecs: [{ id: 11, libelle: 'Algorithmique 1', credits: 4, devoir: 5.1, session: 8, sr: null, note: 6.55, absent: false }] }] },
  { semestre: 'S2', deliberee: false, resultat: null, ues: [] },
] }] };

describe('Notes et résultats', () => {
  it('un semestre par carte : moyenne, crédits, décision, puis le détail lisible', async () => {
    api.mesNotes.mockResolvedValue(NOTES);
    rendre(<MesNotes />);
    expect(await screen.findByRole('heading', { name: 'Semestre 1' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Semestre 2' })).toBeInTheDocument();
    expect(screen.getByText('AJOURNÉ')).toBeInTheDocument();
    expect(screen.getByText('En attente de délibération')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader', { name: 'Rattrapage' })).toHaveLength(1);
    expect(screen.getByText('Aucune note pour ce semestre pour l’instant.')).toBeInTheDocument();
    // Moyenne sous 10 signalée en rouge, rattrapage absent en tiret discret.
    expect(screen.getByText('6,55')).toHaveClass('text-destructive');
    expect(screen.getByText('Fondamentaux de l’informatique')).toBeInTheDocument();
  });
});

describe('Enseignants', () => {
  it('une fiche par enseignant avec ses cours et leurs codes', async () => {
    api.mesEnseignants.mockResolvedValue([
      { id: 6, nom_complet: 'MBEMBA Christelle', grade: 'Docteur', ecs: [{ id: 1, code: 'ALGO1', libelle: 'Algorithmique 1' }, { id: 2, code: 'ARCHI1', libelle: 'Architecture des ordinateurs' }] },
    ]);
    rendre(<MesEnseignants />);
    expect(await screen.findByRole('heading', { level: 2, name: 'MBEMBA Christelle' })).toBeInTheDocument();
    expect(screen.getByText('2 cours dans votre classe')).toBeInTheDocument();
    expect(screen.getByText('ALGO1')).toBeInTheDocument();
    expect(screen.getByText('1 enseignant intervient dans votre classe cette année.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Emploi du temps/ })).toHaveAttribute('href', '/moi/planning');
  });
});
