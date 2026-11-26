import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import BandeTricolore from './BandeTricolore';

describe('BandeTricolore', () => {
  it('trois bandes vert, or, rouge, masquées aux lecteurs d’écran', () => {
    const { container } = render(<BandeTricolore />);
    const bande = container.firstChild;
    expect(bande).toHaveAttribute('aria-hidden', 'true');
    expect([...bande.children].map((e) => e.className)).toEqual([
      expect.stringContaining('bg-uccb-vert'), expect.stringContaining('bg-uccb-or'), expect.stringContaining('bg-uccb-rouge'),
    ]);
  });

  it('surFonce : vert éclairci pour rester visible sur fond vert foncé', () => {
    const { container } = render(<BandeTricolore surFonce />);
    expect(container.firstChild.firstChild).toHaveClass('bg-uccb-vert-clair');
  });

  it('className remplace la hauteur par défaut', () => {
    const { container } = render(<BandeTricolore className="h-2" />);
    expect(container.firstChild).toHaveClass('h-2');
    expect(container.firstChild).not.toHaveClass('h-[3px]');
  });
});
