import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from './LoginPage';
import { useLogin } from './useLogin';

vi.mock('./useLogin', () => ({
  useLogin: vi.fn(),
  parseLoginError: () => 'Identifiant ou mot de passe incorrect.',
}));

const mutate = vi.fn();

function rendre(etat = {}) {
  useLogin.mockReturnValue({ mutate, isPending: false, isError: false, error: null, ...etat });
  return render(<MemoryRouter><LoginPage /></MemoryRouter>);
}

describe('Connexion', () => {
  beforeEach(() => mutate.mockReset());

  it('en-tête mobile séparé par un filet fin, mention de pied centrée', () => {
    rendre();
    const marque = screen.getAllByText('UCCB · ERP').find((e) => e.closest('section[aria-label="Connexion"]'));
    const entete = marque.closest('div[class*="lg:hidden"]');
    expect(entete).toHaveClass('border-b', 'border-border');
    expect(entete).not.toHaveClass('border-b-2');
    expect(screen.getByText(/Système de gestion de l.université/)).toHaveClass('text-center');
  });

  it('Entrée envoie le formulaire', async () => {
    const user = userEvent.setup();
    rendre();
    await user.type(screen.getByLabelText('Identifiant'), 'divine');
    await user.type(screen.getByLabelText('Mot de passe'), 'secret123{Enter}');
    expect(mutate).toHaveBeenCalledWith({ username: 'divine', password: 'secret123' });
  });

  it("l'identifiant vient avant le carrousel", async () => {
    const user = userEvent.setup();
    rendre();
    document.activeElement.blur();
    await user.tab();
    expect(screen.getByLabelText('Identifiant')).toHaveFocus();
  });

  it('afficher le mot de passe au clavier', async () => {
    const user = userEvent.setup();
    rendre();
    screen.getByLabelText('Mot de passe').focus();
    await user.tab();
    const bouton = screen.getByRole('button', { name: 'Afficher le mot de passe' });
    expect(bouton).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('type', 'text');
  });

  it("l'erreur est lisible", () => {
    rendre({ isError: true, error: { response: { status: 401 } } });
    expect(screen.getByRole('alert')).toHaveClass('text-sm');
  });

  it("le bouton en attente annonce la connexion", () => {
    rendre({ isPending: true });
    expect(screen.getByRole('button', { name: 'Connexion…' })).toBeDisabled();
  });
});
