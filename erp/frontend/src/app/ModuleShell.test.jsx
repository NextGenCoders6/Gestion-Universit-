import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import useAuthStore from '@/store/authStore';
import ModuleShell from './ModuleShell';

const MODULE = {
  code: 'test', libelle: 'Module test', chemin: '/test', couleur: '147 70% 28%',
  menu: [{ chemin: 'alpha', libelle: 'Alpha' }, { chemin: 'beta', libelle: 'Bêta' }],
};

function rendre() {
  return render(
    <MemoryRouter initialEntries={['/test/alpha']}>
      <Routes>
        <Route path="/test/*" element={<ModuleShell module={MODULE}><p>Contenu</p></ModuleShell>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Cadre des modules', () => {
  beforeEach(() => {
    useAuthStore.getState().setAuth({
      accessToken: 'a', refreshToken: 'r',
      user: { id: 1, username: 'divine', nom_complet: 'Divine Mboko', roles: [], modules: [] },
    });
  });

  it('aucun titre dans la barre du haut ; le fil d’Ariane marque la page courante', () => {
    rendre();
    const barre = screen.getByRole('banner');
    expect(within(barre).queryByRole('heading')).toBeNull();
    const fil = within(barre).getByRole('navigation', { name: 'Fil d’Ariane' });
    expect(within(fil).getByText('Alpha')).toHaveAttribute('aria-current', 'page');
  });

  it('une seule déconnexion, dans le menu du compte', async () => {
    const user = userEvent.setup();
    rendre();
    expect(screen.queryByText('Déconnexion')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Menu du compte' }));
    const items = await screen.findAllByText('Déconnexion');
    expect(items).toHaveLength(1);
    expect(items[0].closest('[role="menu"]')).not.toBeNull();
  });

  it('menu mobile : dialogue, Échap le ferme, un lien le ferme', async () => {
    const user = userEvent.setup();
    rendre();
    const ouvrir = screen.getByRole('button', { name: 'Ouvrir le menu de navigation' });
    await user.click(ouvrir);
    expect(await screen.findByRole('dialog', { name: 'Navigation' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(ouvrir);
    const dialogue = await screen.findByRole('dialog', { name: 'Navigation' });
    await user.click(within(dialogue).getByRole('link', { name: 'Bêta' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('link', { name: 'Bêta' })).toHaveAttribute('aria-current', 'page');
  });

  it('élément actif du menu en vert plein (marque), liseré à la couleur du module', () => {
    rendre();
    const nav = screen.getAllByRole('link', { name: 'Alpha' }).find((l) => l.getAttribute('aria-current') === 'page' && l.closest('aside'));
    expect(nav).toHaveClass('bg-primary', 'text-primary-foreground', 'before:bg-module');
    expect(screen.getAllByRole('link', { name: 'Bêta' }).find((l) => l.closest('aside'))).not.toHaveClass('bg-primary');
  });

  it('les boutons de la barre du haut ont un anneau de focus visible', () => {
    rendre();
    expect(screen.getByRole('button', { name: 'Menu du compte' })).toHaveClass('focus-visible:ring-2');
    expect(screen.getByRole('button', { name: 'Ouvrir le menu de navigation' })).toHaveClass('focus-visible:ring-2');
  });

  it('en-tête de la barre latérale sur une ligne : « UCCB · ERP », nom complet pour les lecteurs d’écran', () => {
    rendre();
    expect(screen.getByText('· ERP')).toBeInTheDocument();
    expect(screen.getByText('Université Catholique du Congo-Brazzaville')).toHaveClass('sr-only');
  });

  it('bande tricolore lisible sur le vert foncé de la barre latérale', () => {
    const { container } = rendre();
    const bande = container.querySelector('aside [aria-hidden="true"].flex');
    expect(bande.firstChild).toHaveClass('bg-uccb-vert-clair');
    expect(bande).toHaveClass('h-1');
  });
});
