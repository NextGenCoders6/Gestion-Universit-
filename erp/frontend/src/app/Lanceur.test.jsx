import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import useAuthStore from '@/store/authStore';
import Lanceur from './Lanceur';

function connecter({ modules = [], roles = [] } = {}) {
  useAuthStore.getState().setAuth({
    accessToken: 'a', refreshToken: 'r',
    user: { id: 1, username: 'u', nom_complet: 'NGOMA Paul', roles, modules },
  });
}

function rendre() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<Lanceur />} />
          <Route path="/moi/*" element={<p>Mon espace</p>} />
          <Route path="/scolarite/*" element={<p>Page Scolarité</p>} />
          <Route path="/finance/*" element={<p>Page Finance</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Entrée de l’application (plus d’écran des modules)', () => {
  beforeEach(() => useAuthStore.getState().clearAuth());

  it('entre directement dans le premier module, même avec beaucoup de modules', () => {
    connecter({ modules: ['scolarite', 'edt', 'rh', 'finance', 'logistique', 'parametres'].map((code) => ({ code, niveaux: ['responsable'] })) });
    rendre();
    expect(screen.getByText('Page Scolarité')).toBeInTheDocument();
  });

  it('Mon espace en premier pour un enseignant', () => {
    connecter({ roles: ['enseignant'], modules: [{ code: 'finance', niveaux: ['utilisateur'] }] });
    rendre();
    expect(screen.getByText('Mon espace')).toBeInTheDocument();
  });

  it('compte sans aucun espace : le dit, sans écran de modules', () => {
    connecter();
    rendre();
    expect(screen.getByRole('heading', { name: 'Aucun module attribué' })).toBeInTheDocument();
  });
});
