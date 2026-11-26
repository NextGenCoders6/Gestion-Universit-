import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Anneau } from './Graphiques';

describe('Anneau', () => {
  it('colore les segments avec la palette des graphiques (jetons --graphique-n)', () => {
    const { container } = render(<Anneau segments={[{ libelle: 'A', valeur: 1 }, { libelle: 'B', valeur: 1 }]} />);
    const segments = [...container.querySelectorAll('circle[stroke]')];
    expect(segments.map((c) => c.getAttribute('stroke'))).toEqual(['hsl(var(--graphique-1))', 'hsl(var(--graphique-2))']);
  });
});
