import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import FormModal, { LIBELLE_ATTENTE } from './FormModal';

function rendre(props = {}) {
  const onConfirm = vi.fn();
  render(
    <FormModal open onClose={() => {}} title="Nouveau bus" onConfirm={onConfirm} {...props}>
      <label htmlFor="plaque">Plaque</label>
      <input id="plaque" />
    </FormModal>,
  );
  return onConfirm;
}

describe('FormModal', () => {
  it('valide par Entrée dans un champ', async () => {
    const onConfirm = rendre();
    await userEvent.type(screen.getByLabelText('Plaque'), 'CG-001{Enter}');
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('valide par le bouton de confirmation', async () => {
    const onConfirm = rendre({ confirmLabel: 'Ajouter' });
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("n'envoie pas une seconde fois pendant l'enregistrement", async () => {
    const onConfirm = rendre({ isPending: true });
    await userEvent.type(screen.getByLabelText('Plaque'), '{Enter}');
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: LIBELLE_ATTENTE })).toBeDisabled();
  });

  it("Annuler ferme sans valider", async () => {
    const onClose = vi.fn();
    const onConfirm = rendre({ onClose });
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onClose).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('garde un espace entre les boutons du pied', () => {
    rendre();
    const pied = screen.getByRole('button', { name: 'Annuler' }).parentElement;
    expect(pied.className).not.toMatch(/sm:gap-0/);
  });
});
