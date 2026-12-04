import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import SeanceFormDialog from './SeanceFormDialog';

vi.mock('../api');

const LIGNE = {
  ec: 7, classe: 2, ec_code: 'MICRO1', ec_libelle: 'Microéconomie 1', classe_libelle: 'L1 ECO — 2026-2027', semestre: 'S1',
  departement_libelle: 'Économie', heures_max: 48, heures_effectuees: 0, heures_consommees: 0,
  affectations: [{ id: 1, enseignant: 3, enseignant_nom: 'ONDONGO Fabrice', type_seance: null, heures_prevues: 30 }],
};

function rendre(props) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><SeanceFormDialog onFermer={() => {}} {...props} /></QueryClientProvider>);
}

describe('EDT — formulaire de séance', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.anneeEnCours.mockResolvedValue({ id: 1, libelle: '2026-2027' });
    api.listerEnseignements.mockResolvedValue({ results: [LIGNE] });
    api.listerEnseignants.mockResolvedValue([
      { id: 3, nom_complet: 'ONDONGO Fabrice', departement_libelle: 'Économie' },
      { id: 4, nom_complet: 'LOEMBA Clarisse', departement_libelle: 'Gestion' },
    ]);
    api.creerSeance.mockResolvedValue({ id: 99 });
  });

  it('clic sur 10:00 dans la grille : créneau 09:00–11:00, enseignant affecté proposé', async () => {
    const user = userEvent.setup();
    rendre({ initial: { date_seance: '2026-12-02', heure_debut: '10:00' } });
    expect(screen.getByRole('radio', { name: '09:00 – 11:00' })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: /Classe|Choisir une classe/ }));
    await user.click(await screen.findByRole('button', { name: 'ECO' }));
    await user.click(screen.getByRole('button', { name: 'Valider' }));
    await user.selectOptions(screen.getByLabelText(/Matière/), '7');
    await waitFor(() => expect(screen.getByLabelText(/Enseignant/)).toHaveValue('3'));
    expect(screen.getByText(/Affecté à cette matière : ONDONGO Fabrice/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '14:15 – 16:15' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.creerSeance).toHaveBeenCalledWith(expect.objectContaining({
      classe: 2, ec: 7, enseignant: 3, type_seance: 'CM', date_seance: '2026-12-02', heure_debut: '14:15', heure_fin: '16:15',
    })));
  });

  it('« Autre horaire » montre les heures libres', async () => {
    const user = userEvent.setup();
    rendre({ initial: { date_seance: '2026-12-02' } });
    expect(screen.getByLabelText(/Début/)).not.toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Autre horaire' }));
    expect(screen.getByLabelText(/Début/)).toBeVisible();
  });
});
