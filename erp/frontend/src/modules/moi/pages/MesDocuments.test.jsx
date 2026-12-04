import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import MesDocuments from './MesDocuments';

vi.mock('../api', () => ({
  mesDocuments: vi.fn(() => Promise.resolve([])),
  mesEnseignements: vi.fn(() => Promise.resolve([
    { id: 1, ec: 10, classe: 5, ec_code: 'INFO412', ec_libelle: 'Programmation', classe_libelle: 'L2 INFO — 2026-2027' },
    { id: 2, ec: 11, classe: 6, ec_code: 'INFO512', ec_libelle: 'Sécurité', classe_libelle: 'L3 INFO — 2026-2027' },
    { id: 3, ec: 12, classe: 6, ec_code: 'INFO513', ec_libelle: 'Réseaux', classe_libelle: 'L3 INFO — 2026-2027' },
  ])),
  deposerDocument: vi.fn(() => Promise.resolve({ id: 1 })),
  telechargerDocument: vi.fn(),
}));
vi.mock('@/api/client', () => ({ fetchAllPages: vi.fn(() => Promise.resolve([{ code: 'INFO', nom: 'Informatique' }])) }));

function rendre() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MesDocuments /></QueryClientProvider>);
}

describe('Supports de cours', () => {
  it('classe d’abord, puis les cours qui y sont dispensés, puis le dépôt', async () => {
    const user = userEvent.setup();
    rendre();
    expect(screen.getByText('Choisissez d’abord une classe.')).toBeInTheDocument();
    await user.click(await screen.findByRole('radio', { name: /L3 Informatique/ }));
    expect(screen.getByRole('radio', { name: /Sécurité/ })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Programmation/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Réseaux/ }));
    await user.type(screen.getByLabelText('Titre'), 'Chapitre 1');
    await user.click(screen.getByRole('radio', { name: 'TD' }));
    await user.upload(screen.getByLabelText(/Choisir un fichier/), new File(['x'], 'ch1.pdf', { type: 'application/pdf' }));
    expect(screen.getByText('ch1.pdf')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Déposer' }));
    await waitFor(() => expect(api.deposerDocument).toHaveBeenCalled());
    const fd = api.deposerDocument.mock.calls[0][0];
    expect([fd.get('ec'), fd.get('classe'), fd.get('type_doc'), fd.get('titre')]).toEqual(['12', '6', 'td', 'Chapitre 1']);
  });

  it('un seul cours dans la classe : il est choisi d’office', async () => {
    const user = userEvent.setup();
    rendre();
    await user.click(await screen.findByRole('radio', { name: /L2 Informatique/ }));
    expect(screen.getByRole('radio', { name: /Programmation/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('Titre')).toBeEnabled();
  });
});
