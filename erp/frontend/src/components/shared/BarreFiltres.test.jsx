import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import BarreFiltres from './BarreFiltres';

const rendre = (props) => render(
  <BarreFiltres nombre={2} total={5} onEffacer={vi.fn()} mot="trajet" {...props}><label>Champ<input /></label></BarreFiltres>,
);

describe('BarreFiltres', () => {
  it('repliée par défaut, se déplie et se replie', async () => {
    const user = userEvent.setup();
    rendre({ actifs: false });
    const bouton = screen.getByRole('button', { name: /Filtres/ });
    expect(bouton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByLabelText('Champ').closest('[id]')).not.toBeVisible();
    await user.click(bouton);
    expect(bouton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Champ')).toBeVisible();
    await user.click(bouton);
    expect(screen.getByLabelText('Champ').closest('[id]')).not.toBeVisible();
  });

  it('ouverte si un filtre est actif ; compteur et effacement visibles même repliée', async () => {
    const user = userEvent.setup();
    const onEffacer = vi.fn();
    rendre({ actifs: true, onEffacer });
    expect(screen.getByRole('button', { name: /Filtres/ })).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: /Filtres/ }));
    expect(screen.getByRole('status')).toHaveTextContent('2 trajets sur 5');
    await user.click(screen.getByRole('button', { name: /Effacer les filtres/ }));
    expect(onEffacer).toHaveBeenCalled();
  });
});
