import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ListeDeroulante from './ListeDeroulante';

const options = (
  <>
    <option value="">Toutes</option>
    <option value="1">L1 MIP</option>
  </>
);

describe('ListeDeroulante', () => {
  it('reste un <select> natif lié à son libellé, à la hauteur commune des champs (40 px)', () => {
    render(<><label htmlFor="c">Classe</label><ListeDeroulante id="c" defaultValue="">{options}</ListeDeroulante></>);
    const liste = screen.getByLabelText('Classe');
    expect(liste.tagName).toBe('SELECT');
    expect(liste).toHaveClass('h-10', 'appearance-none');
  });

  it('dessine sa propre flèche, masquée aux lecteurs d’écran', () => {
    const { container } = render(<ListeDeroulante aria-label="Classe">{options}</ListeDeroulante>);
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('transmet la ref et les évènements (react-hook-form, filtres)', async () => {
    const ref = createRef();
    const onChange = vi.fn();
    render(<ListeDeroulante ref={ref} aria-label="Classe" onChange={onChange}>{options}</ListeDeroulante>);
    expect(ref.current).toBeInstanceOf(HTMLSelectElement);
    await userEvent.selectOptions(screen.getByLabelText('Classe'), '1');
    expect(onChange).toHaveBeenCalled();
  });

  it('variante compacte pour les tableaux (32 px)', () => {
    render(<ListeDeroulante aria-label="Filière" compacte>{options}</ListeDeroulante>);
    expect(screen.getByLabelText('Filière')).toHaveClass('h-8');
  });
});
