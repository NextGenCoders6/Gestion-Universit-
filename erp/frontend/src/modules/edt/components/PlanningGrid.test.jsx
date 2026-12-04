import { render as rendu, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { vuePlanning } from '../lib/planning';
import PlanningGrid from './PlanningGrid';

vi.mock('@/api/client', () => ({ fetchAllPages: vi.fn(() => Promise.resolve([])) }));
// Les cartes lisent le référentiel des filières (noms complets des classes).
const render = (ui) => rendu(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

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
    expect(await screen.findByText(/2\sh de cours/)).toBeInTheDocument();
    expect(screen.queryByText('Aucune séance sur cette période.')).toBeNull();
  });

  // Les cartes de séance ont un fond teinté translucide (bg-info/10…) : sans fond opaque sous elles,
  // le bleu par défaut de FullCalendar (#3788d8) transparaît et rend le texte illisible.
  it('fond des séances opaque (carte) et sans bordure bleue par défaut', () => {
    const { container } = render(<PlanningGrid events={[]} isLoading={false} isError={false} />);
    const theme = [...container.querySelectorAll('style')].map((s) => s.textContent).join('');
    expect(theme).toContain('--fc-event-bg-color: hsl(var(--card))');
    expect(theme).toContain('--fc-event-border-color: transparent');
  });
});
