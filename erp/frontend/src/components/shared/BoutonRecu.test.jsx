import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import BoutonRecu from './BoutonRecu';

beforeAll(() => {
  URL.createObjectURL = vi.fn(() => 'blob:recu');
  URL.revokeObjectURL = vi.fn();
});

describe('BoutonRecu (aperçu avant téléchargement)', () => {
  it('ouvre l’aperçu, puis télécharge sous le nom du reçu', async () => {
    const user = userEvent.setup();
    const charger = vi.fn(() => Promise.resolve(new Blob(['%PDF'], { type: 'application/pdf' })));
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<BoutonRecu numero="OP-2026-000001" charger={charger} />);
    await user.click(screen.getByRole('button', { name: /Reçu OP-2026-000001/ }));
    expect(await screen.findByTitle('Aperçu du reçu OP-2026-000001')).toHaveAttribute('data', 'blob:recu#view=FitH');
    expect(clic).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Télécharger' }));
    expect(clic).toHaveBeenCalledTimes(1);
    expect(clic.mock.contexts[0].download).toBe('recu-OP-2026-000001.pdf');
    clic.mockRestore();
  });

  it('échec : message et « Réessayer » dans la fenêtre', async () => {
    const user = userEvent.setup();
    const charger = vi.fn().mockRejectedValueOnce(new Error('500')).mockResolvedValueOnce(new Blob(['%PDF']));
    render(<BoutonRecu numero="OP-1" charger={charger} />);
    await user.click(screen.getByRole('button', { name: /Reçu OP-1/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('n’a pas pu être préparé');
    expect(screen.getByRole('button', { name: 'Télécharger' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByTitle('Aperçu du reçu OP-1')).toBeInTheDocument();
  });
});
