import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialogHost } from '@/components/shared/ConfirmDialog';
import * as api from '../api';
import SaisieNotes from './SaisieNotes';

vi.mock('../api');

const CLASSES = [{ id: 1, libelle: 'L1 MIP — 2026-2027', niveau: 'L1', semestres: ['S1', 'S2'], archivee: false,
  ecs: [
    { id: 5, code: 'ALGO', libelle: 'Algorithmique', semestre: 'S1', credits: 4 },
    { id: 6, code: 'ANA', libelle: 'Analyse', semestre: 'S1', credits: 4 },
  ] }];
const GRILLE = { classe: 1, ec: { id: 5, code: 'ALGO', libelle: 'Algorithmique', credits: 4 }, archivee: false, lignes: [
  { note_id: 11, etudiant: 1, matricule: 'UCCB26ALPGR00001', nom_complet: 'ALPHA Grâce', devoir: null, session: null, sr: null, absent: false, moyenne: null },
  { note_id: 12, etudiant: 2, matricule: 'UCCB26BETPA00002', nom_complet: 'BETA Paul', devoir: null, session: null, sr: null, absent: false, moyenne: null },
] };

function rendre() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // Routeur « data » : la garde des modifications utilise useBlocker.
  const router = createMemoryRouter(
    [{ path: '/scolarite/saisie', element: <><SaisieNotes /><ConfirmDialogHost /></> }],
    { initialEntries: ['/scolarite/saisie?classe=1&ec=5'] },
  );
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
}

const ligne = async (nom) => within(await screen.findByRole('row', { name: new RegExp(nom) }));

describe('Scolarité — saisie des notes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.listerClasses.mockResolvedValue(CLASSES);
    api.grilleSaisie.mockResolvedValue(GRILLE);
  });

  it("signale la cellule refusée par le serveur et garde la saisie des autres", async () => {
    api.enregistrerSaisie.mockResolvedValue({ enregistrees: 1, erreurs: { 12: { devoir: 'Note refusée par le serveur.' } } });
    const user = userEvent.setup();
    rendre();
    const alpha = await ligne('ALPHA Grâce');
    const beta = await ligne('BETA Paul');
    await user.type(alpha.getByRole('textbox', { name: 'Devoir — ALPHA Grâce' }), '12');
    await user.type(alpha.getByRole('textbox', { name: 'Session — ALPHA Grâce' }), '14');
    await user.type(beta.getByRole('textbox', { name: 'Devoir — BETA Paul' }), '15');
    await user.click(screen.getAllByRole('button', { name: /Enregistrer/ })[0]);
    await waitFor(() => expect(api.enregistrerSaisie).toHaveBeenCalledWith([
      { note_id: 11, devoir: '12', session: '14', sr: null, absent: false },
      { note_id: 12, devoir: '15', session: null, sr: null, absent: false },
    ]));
    expect(await beta.findByText('Note refusée par le serveur.')).toBeInTheDocument();
    expect(beta.getByRole('textbox', { name: 'Devoir — BETA Paul' })).toHaveValue('15');
    expect(beta.getByRole('textbox', { name: 'Devoir — BETA Paul' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('note hors bornes : message sous l’étudiant, enregistrement bloqué', async () => {
    const user = userEvent.setup();
    rendre();
    const alpha = await ligne('ALPHA Grâce');
    await user.type(alpha.getByRole('textbox', { name: 'Devoir — ALPHA Grâce' }), '25');
    expect(alpha.getByText('Note entre 0 et 20.')).toBeInTheDocument();
    expect(alpha.getByRole('textbox', { name: 'Devoir — ALPHA Grâce' })).toHaveAttribute('aria-invalid', 'true');
    for (const bouton of screen.getAllByRole('button', { name: /Enregistrer/ })) expect(bouton).toBeDisabled();
  });

  it("changer d'EC avec un brouillon demande confirmation ; « Rester » garde la saisie", async () => {
    const user = userEvent.setup();
    const router = rendre();
    const alpha = await ligne('ALPHA Grâce');
    await user.type(alpha.getByRole('textbox', { name: 'Devoir — ALPHA Grâce' }), '12');
    await user.selectOptions(screen.getByLabelText('Élément constitutif'), '6');
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Rester' }));
    expect(alpha.getByRole('textbox', { name: 'Devoir — ALPHA Grâce' })).toHaveValue('12');
    expect(router.state.location.search).toBe('?classe=1&ec=5');
  });

  it('ligne modifiée : la moyenne indique « Non enregistrée »', async () => {
    const user = userEvent.setup();
    rendre();
    const alpha = await ligne('ALPHA Grâce');
    await user.type(alpha.getByRole('textbox', { name: 'Devoir — ALPHA Grâce' }), '12');
    expect(alpha.getByText('Non enregistrée')).toBeInTheDocument();
    expect(alpha.queryByText('…')).not.toBeInTheDocument();
  });

  it("barre d'enregistrement en bas dès la première modification", async () => {
    const user = userEvent.setup();
    rendre();
    expect(screen.queryByRole('button', { name: 'Annuler les modifications' })).not.toBeInTheDocument();
    const alpha = await ligne('ALPHA Grâce');
    await user.type(alpha.getByRole('textbox', { name: 'Devoir — ALPHA Grâce' }), '12');
    const boutons = screen.getAllByRole('button', { name: 'Enregistrer (1)' });
    expect(boutons).toHaveLength(2);
    expect(boutons[1].closest('.sticky')).toHaveClass('bottom-0');
    await user.click(screen.getByRole('button', { name: 'Annuler les modifications' }));
    expect(alpha.getByRole('textbox', { name: 'Devoir — ALPHA Grâce' })).toHaveValue('');
  });

  it('semestre délibéré : grille en lecture seule', async () => {
    api.grilleSaisie.mockResolvedValue({ ...GRILLE, deliberee: true });
    rendre();
    expect(await screen.findByText(/déjà délibéré/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Devoir — ALPHA Grâce' })).toBeDisabled();
  });
});
