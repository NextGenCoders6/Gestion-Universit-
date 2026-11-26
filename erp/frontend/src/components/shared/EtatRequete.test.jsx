import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import EtatRequete from './EtatRequete';

const requete = (etat) => ({ isLoading: false, isError: false, isFetching: false, data: undefined, error: null, refetch: vi.fn(), ...etat });

describe('EtatRequete', () => {
  it('chargement : zone occupée, sans le contenu', () => {
    const { container } = render(<EtatRequete requete={requete({ isLoading: true, isFetching: true })} lignes={2}>{() => <p>Contenu</p>}</EtatRequete>);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelectorAll('.animate-pulse')).toHaveLength(2);
    expect(screen.queryByText('Contenu')).toBeNull();
  });

  it('erreur : alerte avec le message du serveur, « Réessayer » relance la requête', async () => {
    const r = requete({ isError: true, error: { response: { status: 403, data: { detail: 'Accès refusé.' } } } });
    render(<EtatRequete requete={r}>{() => <p>Contenu</p>}</EtatRequete>);
    expect(screen.getByRole('alert')).toHaveTextContent('Accès refusé.');
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(r.refetch).toHaveBeenCalledTimes(1);
  });

  it('succès : contenu rendu avec les données', () => {
    render(<EtatRequete requete={requete({ data: { n: 3 } })}>{(d) => <p>{d.n} bus</p>}</EtatRequete>);
    expect(screen.getByText('3 bus')).toBeInTheDocument();
  });

  it('requête désactivée (pas encore de sélection) : rien', () => {
    const { container } = render(<EtatRequete requete={requete({})}>{() => <p>Contenu</p>}</EtatRequete>);
    expect(container).toBeEmptyDOMElement();
  });
});
