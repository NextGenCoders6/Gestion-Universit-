import { useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import Champ from '@/components/shared/Champ';
import { Input } from './input';

function Formulaire({ onSubmit, defaut = '' }) {
  const form = useForm({ defaultValues: { date: defaut } });
  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <Champ nom="date" label="Date" type="date" register={form.register} />
      <button type="button" onClick={() => form.reset({ date: '2027-01-05' })}>Réinitialiser</button>
      <button type="submit">Envoyer</button>
    </form>
  );
}

function Controle() {
  const [valeur, setValeur] = useState('2026-11-28');
  return (
    <>
      <label htmlFor="d">Du</label>
      <Input id="d" type="date" value={valeur} onChange={(e) => setValeur(e.target.value)} />
      <output>{valeur || 'vide'}</output>
      <button type="button" onClick={() => setValeur('')}>Effacer</button>
    </>
  );
}

describe('SaisieDate', () => {
  it('affiche jj/mm/aaaa et envoie la valeur ISO au formulaire', async () => {
    const onSubmit = vi.fn();
    render(<Formulaire onSubmit={onSubmit} />);
    const champ = screen.getByLabelText('Date');
    expect(champ).toHaveAttribute('placeholder', 'jj/mm/aaaa');
    await userEvent.type(champ, '28112026');
    expect(champ).toHaveValue('28/11/2026');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
    expect(onSubmit.mock.calls[0][0]).toEqual({ date: '2026-11-28' });
  });

  it('valeur par défaut et reset du formulaire reflétés à l’affichage', async () => {
    render(<Formulaire onSubmit={vi.fn()} defaut="2026-10-01" />);
    const champ = screen.getByLabelText('Date');
    expect(champ).toHaveValue('01/10/2026');
    await userEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(champ).toHaveValue('05/01/2027');
  });

  it('date incomplète ou impossible : valeur vide', async () => {
    const onSubmit = vi.fn();
    render(<Formulaire onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Date'), '31022026');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
    expect(onSubmit.mock.calls[0][0]).toEqual({ date: '' });
  });

  it('champ contrôlé : saisie, puis remise à zéro par le parent', async () => {
    render(<Controle />);
    const champ = screen.getByLabelText('Du');
    expect(champ).toHaveValue('28/11/2026');
    await userEvent.clear(champ);
    expect(screen.getByText('vide')).toBeInTheDocument();
    await userEvent.type(champ, '05012027');
    expect(screen.getByText('2027-01-05')).toBeInTheDocument();
    await act(async () => { await userEvent.click(screen.getByRole('button', { name: 'Effacer' })); });
    expect(champ).toHaveValue('');
  });

  it('heure et mois au format français', () => {
    render(<><Input aria-label="Heure" type="time" defaultValue="14:30" /><Input aria-label="Mois" type="month" defaultValue="2026-11" /></>);
    expect(screen.getByLabelText('Heure')).toHaveValue('14:30');
    expect(screen.getByLabelText('Mois')).toHaveValue('11/2026');
  });
});
