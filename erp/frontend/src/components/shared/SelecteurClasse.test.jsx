import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import SelecteurClasse from './SelecteurClasse';
import { fetchAllPages } from '@/api/client';

vi.mock('@/api/client', () => ({
  fetchAllPages: vi.fn(() => Promise.resolve([{ code: 'INFO', nom: 'Informatique' }, { code: 'MIP', nom: 'Mathématiques-Informatique-Physique' }])),
}));

const CLASSES = [
  { id: 1, libelle: 'L1 MIP — 2026-2027', annee_libelle: '2026-2027' },
  { id: 2, libelle: 'L1 BCG — 2026-2027', annee_libelle: '2026-2027' },
  { id: 3, libelle: 'L2 INFO — 2026-2027', annee_libelle: '2026-2027' },
  { id: 4, libelle: 'L3 INFO — 2026-2027', annee_libelle: '2026-2027' },
  { id: 9, libelle: 'L1 MIP — 2027-2028', annee_libelle: '2027-2028' },
];

function Selecteur({ onChange, ...props }) {
  const [valeur, setValeur] = useState('');
  return (
    <SelecteurClasse id="c" classes={CLASSES} anneeCourante="2026-2027" valeur={valeur}
      onChange={(v) => { setValeur(v); onChange(v); }} optionToutes="Toutes les classes" {...props} />
  );
}

function Banc({ onChange = () => {}, ...props }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}><Selecteur onChange={onChange} {...props} /></QueryClientProvider>;
}

const ouvrir = (user) => user.click(screen.getByRole('button', { name: /Classe|Toutes les classes|Choisir une classe/ }));
const puce = (nom) => screen.getByRole('button', { name: nom });

describe('SelecteurClasse (panneau « Filtrer par classe »)', () => {
  it('niveau puis filière, appliqué par « Afficher les résultats »', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Banc onChange={onChange} />);
    await ouvrir(user);
    expect(screen.getByText('Filtrer par classe')).toBeInTheDocument();
    await user.click(puce('L1'));
    // Année en cours seulement, filières du niveau choisi.
    expect(screen.queryByRole('button', { name: 'Informatique' })).not.toBeInTheDocument();
    await user.click(puce('BCG'));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(puce('Afficher les résultats'));
    expect(onChange).toHaveBeenCalledWith('2');
    expect(screen.getByRole('button', { name: 'Classe' })).toHaveTextContent('L1 BCG');
  });

  it('nom complet de la filière dans le champ (L3 Informatique)', async () => {
    const user = userEvent.setup();
    render(<Banc />);
    await ouvrir(user);
    await user.click(puce('L3'));
    await user.click(await screen.findByRole('button', { name: 'Informatique' }));
    await user.click(puce('Afficher les résultats'));
    expect(screen.getByRole('button', { name: 'Classe' })).toHaveTextContent('L3 Informatique');
  });

  it('filière présente à plusieurs niveaux : il faut préciser le niveau', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Banc onChange={onChange} />);
    await ouvrir(user);
    await user.click(await screen.findByRole('button', { name: 'Informatique' }));
    expect(screen.getByText('Précisez le niveau : L2 ou L3')).toBeInTheDocument();
    // L1 : le portail garde son sigle (MIP), pas son nom long.
    await user.click(puce('L1'));
    expect(puce('MIP')).toBeInTheDocument();
    await user.click(puce('Tous'));
    await user.click(puce('Informatique'));
    expect(puce('Afficher les résultats')).toBeDisabled();
    await user.click(puce('L3'));
    await user.click(puce('Afficher les résultats'));
    expect(onChange).toHaveBeenCalledWith('4');
  });

  it('filière présente à un seul niveau : ce niveau est sélectionné d’office', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Banc onChange={onChange} />);
    await ouvrir(user);
    await user.click(puce('MIP'));
    expect(puce('L1')).toHaveAttribute('aria-pressed', 'true');
    await user.click(puce('Afficher les résultats'));
    expect(onChange).toHaveBeenCalledWith('1');
  });

  it('« Réinitialiser » puis appliquer revient à toutes les classes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Banc onChange={onChange} />);
    await ouvrir(user);
    await user.click(puce('MIP'));
    await user.click(puce('Réinitialiser'));
    await user.click(puce('Afficher les résultats'));
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('`annee` montre une autre année (page Archives)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Banc onChange={onChange} annee="2027-2028" />);
    await ouvrir(user);
    expect(screen.queryByRole('button', { name: 'BCG' })).not.toBeInTheDocument();
    await user.click(puce('MIP'));
    await user.click(puce('Afficher les résultats'));
    expect(onChange).toHaveBeenCalledWith('9');
  });

  it('formulaire (sans « toutes ») : « Valider » attend une classe précise', async () => {
    const user = userEvent.setup();
    render(<Banc optionToutes={undefined} />);
    await ouvrir(user);
    expect(screen.queryByRole('button', { name: 'Toutes les filières' })).not.toBeInTheDocument();
    expect(puce('Valider')).toBeDisabled();
  });

  it('plusieurs facultés : choix de la faculté et filières rangées par faculté', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const classes = [
      { id: 3, libelle: 'L2 INFO — 2026-2027', annee_libelle: '2026-2027', faculte_code: 'FST', faculte_nom: 'Faculté des Sciences et Techniques' },
      { id: 5, libelle: 'L2 GEST — 2026-2027', annee_libelle: '2026-2027', faculte_code: 'FSE', faculte_nom: 'Faculté des Sciences Économiques' },
      { id: 6, libelle: 'L3 GEST — 2026-2027', annee_libelle: '2026-2027', faculte_code: 'FSE', faculte_nom: 'Faculté des Sciences Économiques' },
    ];
    render(<Banc classes={classes} onChange={onChange} />);
    await ouvrir(user);
    // Intertitres par faculté, sans le mot « Faculté ».
    expect(screen.getByRole('group', { name: 'Sciences et Techniques' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Sciences Économiques' })).toBeInTheDocument();
    await user.click(puce('Sciences Économiques'));
    expect(screen.queryByRole('button', { name: 'Informatique' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'L2' })).toBeInTheDocument();
    // La faculté seule ne désigne pas une classe.
    expect(puce('Afficher les résultats')).toBeDisabled();
    await user.click(puce('GEST'));
    await user.click(puce('L3'));
    await user.click(puce('Afficher les résultats'));
    expect(onChange).toHaveBeenCalledWith('6');
  });

  it('classes connues par leur seul libellé : faculté retrouvée dans le référentiel', async () => {
    const referentiel = {
      '/core/filieres/': [{ code: 'INFO', nom: 'Informatique', faculte_code: 'FST' }, { code: 'GEST', nom: 'Gestion', faculte_code: 'FSE' }],
      '/core/portails/': [{ code: 'MIP', faculte_code: 'FST' }],
      '/core/facultes/': [{ code: 'FST', nom: 'Faculté des Sciences et Techniques' }, { code: 'FSE', nom: 'Faculté des Sciences Économiques' }],
    };
    fetchAllPages.mockImplementation((url) => Promise.resolve(referentiel[url] ?? []));
    const user = userEvent.setup();
    const classes = [
      { id: 1, libelle: 'L1 MIP — 2026-2027', annee_libelle: '2026-2027' },
      { id: 3, libelle: 'L2 INFO — 2026-2027', annee_libelle: '2026-2027' },
      { id: 5, libelle: 'L2 GEST — 2026-2027', annee_libelle: '2026-2027' },
    ];
    render(<Banc classes={classes} />);
    await ouvrir(user);
    await user.click(await screen.findByRole('button', { name: 'Sciences et Techniques' }));
    expect(screen.getByRole('button', { name: 'MIP' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Informatique' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gestion' })).not.toBeInTheDocument();
  });
});
