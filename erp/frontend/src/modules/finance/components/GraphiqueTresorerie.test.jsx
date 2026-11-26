import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import GraphiqueTresorerie from './GraphiqueTresorerie';

const mois = (n, actifs) => Array.from({ length: n }, (_, i) => ({
  mois: `2026-${String(i + 1).padStart(2, '0')}`, recettes: actifs.includes(i) ? 1000 : 0, depenses: 0,
}));

describe('GraphiqueTresorerie', () => {
  it('libellés des axes en 12 px', () => {
    const { container } = render(<GraphiqueTresorerie donnees={mois(12, [0, 1, 2, 3])} />);
    const textes = [...container.querySelectorAll('svg text')];
    expect(textes.length).toBeGreaterThan(0);
    for (const t of textes) expect(t.getAttribute('class')).toContain('text-[12px]');
  });

  it('prévient quand peu de mois ont des écritures', () => {
    render(<GraphiqueTresorerie donnees={mois(12, [9, 10])} />);
    expect(screen.getByText(/Seuls 2 mois sur 12 ont des écritures/)).toBeInTheDocument();
  });

  it('pas d’avertissement quand les données sont fournies', () => {
    render(<GraphiqueTresorerie donnees={mois(12, [0, 1, 2, 3, 4, 5])} />);
    expect(screen.queryByText(/ont des écritures/)).not.toBeInTheDocument();
  });
});
