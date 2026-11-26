import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PageHeader from './PageHeader';

describe('PageHeader', () => {
  it('titre sur l’échelle typographique commune (titre-page)', () => {
    render(<PageHeader titre="Étudiants" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Étudiants' })).toHaveClass('titre-page');
  });
});
