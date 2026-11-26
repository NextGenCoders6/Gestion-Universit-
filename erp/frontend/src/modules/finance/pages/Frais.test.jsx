import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import Frais from './Frais';

vi.mock('../api');

function rendre() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}><MemoryRouter initialEntries={['/finance/frais?page=3']}><Frais /></MemoryRouter></QueryClientProvider>,
  );
}

describe('Frais — recherche', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.listerFrais.mockResolvedValue({ count: 0, results: [] });
  });
  afterEach(() => vi.useRealTimers());

  it('cherche pendant la frappe, une seule fois après 300 ms de pause, en revenant à la page 1', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    rendre();
    await vi.waitFor(() => expect(api.listerFrais).toHaveBeenCalledTimes(1));
    await user.type(screen.getByRole('textbox', { name: 'Rechercher' }), 'BAK');
    expect(api.listerFrais).toHaveBeenCalledTimes(1);
    await act(async () => { vi.advanceTimersByTime(300); });
    await vi.waitFor(() => expect(api.listerFrais).toHaveBeenCalledTimes(2));
    expect(api.listerFrais).toHaveBeenLastCalledWith({ q: 'BAK', statut: undefined, retard: undefined, page: 1 });
  });
});
