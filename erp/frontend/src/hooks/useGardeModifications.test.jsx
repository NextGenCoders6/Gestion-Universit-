import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ConfirmDialogHost } from '@/components/shared/ConfirmDialog';
import { useGardeModifications } from './useGardeModifications';

function Page({ actif }) {
  useGardeModifications(actif);
  return <Link to="/autre">Autre page</Link>;
}

function rendre(actif) {
  const router = createMemoryRouter([
    { path: '/', element: <><Page actif={actif} /><ConfirmDialogHost /></> },
    { path: '/autre', element: <h1>Autre</h1> },
  ]);
  render(<RouterProvider router={router} />);
  return router;
}

describe('useGardeModifications', () => {
  it('demande confirmation avant de quitter ; « Rester » garde la page', async () => {
    const user = userEvent.setup();
    const router = rendre(true);
    await user.click(screen.getByRole('link', { name: 'Autre page' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Des modifications ne sont pas enregistrées');
    await user.click(screen.getByRole('button', { name: 'Rester' }));
    expect(router.state.location.pathname).toBe('/');
  });

  it('« Quitter sans enregistrer » laisse partir', async () => {
    const user = userEvent.setup();
    const router = rendre(true);
    await user.click(screen.getByRole('link', { name: 'Autre page' }));
    await user.click(await screen.findByRole('button', { name: 'Quitter sans enregistrer' }));
    expect(await screen.findByRole('heading', { name: 'Autre' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/autre');
  });

  it('sans modification, la navigation passe sans confirmation', async () => {
    const user = userEvent.setup();
    rendre(false);
    await user.click(screen.getByRole('link', { name: 'Autre page' }));
    expect(await screen.findByRole('heading', { name: 'Autre' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
