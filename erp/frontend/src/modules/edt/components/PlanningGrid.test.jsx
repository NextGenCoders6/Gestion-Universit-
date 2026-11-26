import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { vuePlanning } from '../lib/planning';
import PlanningGrid from './PlanningGrid';

describe('vuePlanning', () => {
  it('jour sous 768 px', () => expect(vuePlanning(375)).toBe('timeGridDay'));
  it('semaine à partir de 768 px', () => expect(vuePlanning(768)).toBe('timeGridWeek'));
});

describe('PlanningGrid', () => {
  it('période vide : message au-dessus de la grille', async () => {
    render(<PlanningGrid events={[]} isLoading={false} isError={false} />);
    expect(await screen.findByText('Aucune séance sur cette période.')).toBeInTheDocument();
  });

  it("pas de message quand la période a des séances", async () => {
    const debut = new Date();
    debut.setHours(9, 0, 0, 0);
    if (debut.getDay() === 0) debut.setDate(debut.getDate() + 1);
    const fin = new Date(debut.getTime() + 2 * 3600 * 1000);
    render(<PlanningGrid events={[{ id: '1', title: 'Algo', start: debut.toISOString(), end: fin.toISOString() }]}
      isLoading={false} isError={false} />);
    expect(await screen.findByText(/2h de cours/)).toBeInTheDocument();
    expect(screen.queryByText('Aucune séance sur cette période.')).toBeNull();
  });
});
