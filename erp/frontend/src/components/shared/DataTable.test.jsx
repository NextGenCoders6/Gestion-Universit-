import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DataTable from './DataTable';

const COLONNES = [
  { key: 'nom', label: 'Nom' },
  { key: 'classe', label: 'Classe' },
  { key: 'solde', label: 'Solde', render: (r) => `${r.solde} FCFA` },
];
const LIGNES = [
  { id: 1, nom: 'ALPHA Grâce', classe: 'L1 MIP', solde: 1000 },
  { id: 2, nom: 'BETA Paul', classe: 'L2 INFO', solde: 0 },
];

/** Simule la largeur d'écran lue par matchMedia. */
function ecran(etroit) {
  vi.stubGlobal('matchMedia', (q) => ({
    matches: q === '(max-width: 767px)' ? etroit : false,
    media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
}

describe('DataTable', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('écran large : un tableau', () => {
    ecran(false);
    render(<DataTable columns={COLONNES} data={LIGNES} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('écran étroit : une carte par ligne, titre puis paires libellé / valeur', () => {
    ecran(true);
    render(<DataTable columns={COLONNES} data={LIGNES} />);
    expect(screen.queryByRole('table')).toBeNull();
    const cartes = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(cartes).toHaveLength(2);
    const premiere = within(cartes[0]);
    expect(premiere.getByText('ALPHA Grâce')).toBeInTheDocument();
    expect(premiere.getByText('Classe').tagName).toBe('DT');
    expect(premiere.getByText('1000 FCFA').tagName).toBe('DD');
    expect(premiere.queryByText('Nom')).toBeNull();
  });

  it('colonnePrincipale choisit le titre de la carte', () => {
    ecran(true);
    render(<DataTable columns={COLONNES} data={LIGNES} colonnePrincipale="classe" />);
    const carte = within(screen.getAllByRole('listitem')[0]);
    expect(carte.getByText('Nom').tagName).toBe('DT');
    expect(carte.queryByText('Classe')).toBeNull();
  });

  it('écran étroit : message de liste vide', () => {
    ecran(true);
    render(<DataTable columns={COLONNES} data={[]} emptyMessage="Aucun étudiant." />);
    expect(screen.getByText('Aucun étudiant.')).toBeInTheDocument();
  });

  it('écran étroit : actions de 40 px', () => {
    ecran(true);
    const { unmount } = render(
      <DataTable columns={COLONNES} data={LIGNES} onEdit={() => {}} actionsEnMenu libelleLigne={(r) => r.nom} />,
    );
    expect(screen.getByRole('button', { name: 'Actions pour ALPHA Grâce' })).toHaveClass('size-10', 'text-muted-foreground');
    unmount();
    render(<DataTable columns={COLONNES} data={LIGNES} onEdit={() => {}} onDelete={() => {}} />);
    const carte = within(screen.getAllByRole('listitem')[0]);
    expect(carte.getByRole('button', { name: /Modifier/ })).toHaveClass('h-10');
    expect(carte.getByRole('button', { name: /Supprimer/ })).toHaveClass('h-10');
  });
});
