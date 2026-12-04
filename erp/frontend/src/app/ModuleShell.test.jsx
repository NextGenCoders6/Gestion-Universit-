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

function rendre(chemin = '/test/alpha') {
  return render(
    <MemoryRouter initialEntries={[chemin]}>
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
      user: {
        id: 1, username: 'divine', nom_complet: 'Divine Mboko', roles: [], modules: [],
        profil: 'Chef de département, Informatique', annee_courante: '2026-2027',
      },
    });
  });

  it('premier niveau : le nom du module, sans fil d’Ariane ni titre', () => {
    rendre();
    const barre = screen.getByRole('banner');
    expect(within(barre).queryByRole('heading')).toBeNull();
    expect(within(barre).queryByRole('navigation', { name: 'Fil d’Ariane' })).toBeNull();
    expect(within(barre).getByText('Module test')).toBeInTheDocument();
    expect(within(barre).queryByText('Alpha')).toBeNull();
  });

  it('sous une entrée du menu : fil d’Ariane « Module › Entrée », l’entrée ramène à sa liste', () => {
    rendre('/test/alpha/12');
    const fil = within(screen.getByRole('banner')).getByRole('navigation', { name: 'Fil d’Ariane' });
    expect(within(fil).getByText('Module test')).toBeInTheDocument();
    expect(within(fil).getByRole('link', { name: 'Alpha' })).toHaveAttribute('href', '/test/alpha');
  });

  it('année en cours au centre ; nom et profil dans le menu du compte', () => {
    rendre();
    const barre = screen.getByRole('banner');
    expect(within(barre).getByText('2026-2027')).toBeInTheDocument();
    const compte = within(barre).getByRole('button', { name: /menu du compte/i });
    expect(within(compte).getByText('Divine Mboko')).toBeInTheDocument();
    expect(within(compte).getByText('Chef de département, Informatique')).toBeInTheDocument();
  });

  it('barre latérale : en-tête à la marque de l’université, sans nom de module ni « ERP », sans carte séparée', () => {
    rendre();
    const aside = document.querySelector('aside');
    const sigle = within(aside).getByText('UCCB');
    expect(sigle).toHaveClass('font-semibold');
    expect(sigle.parentElement).toHaveTextContent(/^UCCBUniversité Catholique du Congo-Brazzaville$/);
    expect(within(aside).queryByText(/ERP/)).toBeNull();
    expect(within(aside).queryByText('Module test')).toBeNull();
    expect(aside.querySelector('.ring-white\\/10')).toBeNull();
  });

  it('une seule déconnexion, dans le menu du compte', async () => {
    const user = userEvent.setup();
    rendre();
    expect(screen.queryByText('Déconnexion')).toBeNull();
    await user.click(screen.getByRole('button', { name: /menu du compte/i }));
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

  it('élément actif du menu en vert plein (marque), sans barre de couleur', () => {
    rendre();
    const nav = screen.getAllByRole('link', { name: 'Alpha' }).find((l) => l.getAttribute('aria-current') === 'page' && l.closest('aside'));
    expect(nav).toHaveClass('bg-primary', 'text-primary-foreground');
    expect(nav).not.toHaveClass('before:bg-module');
    expect(screen.getAllByRole('link', { name: 'Bêta' }).find((l) => l.closest('aside'))).not.toHaveClass('bg-primary');
  });

  it('les boutons de la barre du haut ont un anneau de focus visible', () => {
    rendre();
    expect(screen.getByRole('button', { name: /menu du compte/i })).toHaveClass('focus-visible:ring-2');
    expect(screen.getByRole('button', { name: 'Ouvrir le menu de navigation' })).toHaveClass('focus-visible:ring-2');
  });

  it('nom complet de l’université visible sous le sigle, coupé en deux lignes avant « du »', () => {
    rendre();
    const nom = within(document.querySelector('aside')).getByText('UCCB').nextElementSibling;
    expect(nom).toHaveTextContent('Université Catholique du Congo-Brazzaville');
    expect([...nom.children].map((x) => x.textContent)).toEqual(['Université Catholique', 'du Congo-Brazzaville']);
    expect(nom).not.toHaveClass('sr-only');
  });

  it('pas de bande tricolore dans l’application (réservée à la page de connexion)', () => {
    const { container } = rendre();
    expect(container.querySelector('.bg-uccb-rouge')).toBeNull();
  });
});

describe('Cadre des modules — ordre des sections', () => {
  it('les sections gardent l’ordre du registre, quel que soit l’espace affiché', async () => {
    const { moduleParCode } = await import('./modules');
    useAuthStore.getState().setAuth({
      accessToken: 'a', refreshToken: 'r',
      user: {
        id: 1, username: 'admin', nom_complet: 'admin', roles: [], annee_courante: '2026-2027',
        modules: ['edt', 'rh', 'finance', 'logistique'].map((code) => ({ code, niveaux: ['responsable'] })),
      },
    });
    const ordre = (code) => {
      const m = moduleParCode(code);
      const { unmount } = render(
        <MemoryRouter initialEntries={[`${m.chemin}/${m.menu[0].chemin}`]}>
          <Routes><Route path={`${m.chemin}/*`} element={<ModuleShell module={m}><p>Contenu</p></ModuleShell>} /></Routes>
        </MemoryRouter>,
      );
      const aside = screen.getAllByRole('navigation', { name: 'Navigation' })[0];
      const libelles = within(aside).getAllByRole('region').map((s) => s.getAttribute('aria-label'));
      unmount();
      return libelles;
    };
    const depuisEdt = ordre('edt');
    expect(depuisEdt.length).toBeGreaterThan(1);
    expect(ordre('finance')).toEqual(depuisEdt);
  });
});
