import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import useAuthStore from '@/store/authStore';
import EnTeteAccueil from './EnTeteAccueil';

const connecter = (user) => useAuthStore.getState().setAuth({ accessToken: 'a', refreshToken: 'r', user });

describe('EnTeteAccueil', () => {
  beforeEach(() => useAuthStore.getState().clearAuth());

  it('salue au prénom : le nom complet est déjà dans la barre du haut', () => {
    connecter({ id: 1, username: 'etudiant', nom_complet: 'MABIALA Grâce', prenom: 'Grâce' });
    render(<EnTeteAccueil />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^(Bonjour|Bonsoir), Grâce$/);
  });

  it('nom complet faute de prénom connu', () => {
    connecter({ id: 1, username: 'admin', nom_complet: 'admin', prenom: null });
    render(<EnTeteAccueil />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/, admin$/);
  });
});
