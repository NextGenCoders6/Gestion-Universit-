import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import TableauDeBord from './TableauDeBord';

vi.mock('../api');
vi.mock('../components/GraphiqueTresorerie', () => ({ default: () => null }));

const DONNEES = {
  annee_libelle: '2026-2027', solde: 1, recettes: 1, depenses: 0, frais_encaisses: 10, frais_attendus: 100, taux_recouvrement: 10,
  montant_en_retard: 5, dossiers_en_retard: 2, dossiers: 10, paie_en_attente: 0,
  dossiers_sans_tarif: 1, trop_percus: 1, montant_trop_percu: 5000,
};

describe('Finance — tableau de bord', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.tableauDeBord.mockResolvedValue(DONNEES);
    api.listerFrais.mockResolvedValue({ count: 1, results: [
      { id: 7, nom_complet: 'MABIALA Grâce', matricule: 'E-001', classe_libelle: 'L2 Droit', montant_en_retard: 185000 },
    ] });
  });

  it('liste les dossiers en retard, chacun menant à son dossier', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TableauDeBord /></MemoryRouter></QueryClientProvider>);
    const lien = await screen.findByRole('link', { name: /MABIALA Grâce/ });
    expect(lien).toHaveAttribute('href', '/frais/7');
    expect(api.listerFrais).toHaveBeenCalledWith({ retard: 'true', page: 1 });
    expect(screen.getByRole('link', { name: /Voir les 2 dossiers en retard/ })).toHaveAttribute('href', '/frais?retard=true');
  });

  it('les alertes occupent toute la largeur, une par ligne', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TableauDeBord /></MemoryRouter></QueryClientProvider>);
    const alerte = await screen.findByText(/faute de tarif/);
    const liste = alerte.closest('ul');
    expect(liste).not.toBeNull();
    expect(liste.className).not.toMatch(/grid-cols-2/);
    expect(liste.children).toHaveLength(2);
  });
});
