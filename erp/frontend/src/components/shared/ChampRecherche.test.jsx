import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ChampRecherche from './ChampRecherche';

describe('ChampRecherche', () => {
  it('champ « Rechercher » avec la loupe dans le champ, sans bouton séparé', () => {
    const { container } = render(<ChampRecherche id="r" valeur="" onChange={() => {}} placeholder="Nom ou matricule" />);
    const champ = screen.getByRole('textbox', { name: 'Rechercher' });
    expect(champ).toHaveClass('h-10', 'pl-9');
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('search')).toBeInTheDocument();
  });

  it('remonte la saisie et valide avec Entrée', async () => {
    const onChange = vi.fn();
    const onValider = vi.fn();
    render(<ChampRecherche id="r" valeur="" onChange={onChange} onValider={onValider} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Rechercher' }), 'B{Enter}');
    expect(onChange).toHaveBeenCalledWith('B');
    expect(onValider).toHaveBeenCalled();
  });
});
