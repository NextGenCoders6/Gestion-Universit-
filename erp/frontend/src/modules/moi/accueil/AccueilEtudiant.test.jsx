import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useAuthStore from '@/store/authStore';
import * as api from '../api';
import AccueilEtudiant from './AccueilEtudiant';

vi.mock('../api', () => ({
  mesNotes: vi.fn(), monPlanningEtudiant: vi.fn(), mesEnseignants: vi.fn(), mesFrais: vi.fn(),
}));

const NOTES = { matricule: 'M', inscriptions: [{ resultats_masques: false, semestres: [
  { semestre: 'S1', deliberee: true, resultat: { moyenne: 6.98, decision: 'AJOURNÉ', credits_obtenus: 15, credits_totaux: 30 },
    ues: [{ id: 1, code: 'UE-MIP-S1-1', libelle: 'Fondamentaux de l’informatique', moyenne_ue: 6.54 },
      { id: 2, code: 'UE-MIP-S1-2', libelle: 'Mathématiques générales', moyenne_ue: 12.1 }] },
  { semestre: 'S2', deliberee: false, resultat: null, ues: [] }] }] };
const seance = (jour, debut, fin, extra = {}) => ({
  id: `${jour}${debut}`, ec_code: 'ALGO1', ec_libelle: 'Algorithmique 1', enseignant_nom: 'MBEMBA Christelle', type_seance: 'CM',
  statut: 'Confirmée', creneau_effectif: { jour, debut, fin }, ...extra,
});
const FRAIS = [{ id: 1, inscription_statut: 'active', reste: 1200000, en_retard: false,
  prochaine_echeance: { mois: '2026-12', date_limite: '2027-01-05', montant: 150000, paye: 0 } }];

function rendre() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><AccueilEtudiant /></MemoryRouter></QueryClientProvider>);
}
const carte = (libelle) => screen.getByText(libelle).closest('a');

describe('Accueil étudiant', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 19, 9, 30));
    useAuthStore.getState().setAuth({ accessToken: 'a', refreshToken: 'r',
      user: { id: 1, username: 'etudiant', nom_complet: 'MABIALA Grâce', roles: ['etudiant'], modules: [] } });
    api.mesNotes.mockResolvedValue(NOTES);
    api.monPlanningEtudiant.mockResolvedValue([seance('2026-11-19', '08:00', '10:00'), seance('2026-11-20', '14:00', '16:00')]);
    api.mesFrais.mockResolvedValue(FRAIS);
  });
  afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

  it('titre de la semaine, puis résume moyenne, crédits, heures et frais', async () => {
    rendre();
    expect(screen.getByRole('heading', { level: 1, name: 'Semaine du 16 novembre' })).toBeInTheDocument();
    expect(screen.getByText('Jeudi 19 novembre 2026')).toBeInTheDocument();
    expect(await screen.findByText('6,98 /20')).toBeInTheDocument();
    expect(screen.getByText('AJOURNÉ')).toHaveClass('text-destructive');
    expect(screen.getByText('Semestre 1')).toBeInTheDocument();
    expect(carte('Crédits obtenus')).toHaveTextContent('15 / 30');
    expect(screen.getByText('Année en cours, 1 semestre délibéré')).toBeInTheDocument();
    // 08:00–10:00 encore en cours à 9 h 30 : rien de fait sur les 4 h prévues
    expect(await screen.findByText('Faites sur prévues cette semaine')).toBeInTheDocument();
    expect(carte('Heures de cours')).toHaveTextContent('0 / 4 h');
    // une seule carte pour les frais : reste en grand, prochaine échéance dessous
    expect(await screen.findByText(/^1\s200\s000$/)).toBeInTheDocument();
    expect(carte('Reste à payer')).toHaveTextContent(/Prochaine échéance : 150\s000 FCFA avant le 05\/01\/2027/);
    expect(screen.queryByText('Prochaine échéance', { selector: 'p.text-sm' })).not.toBeInTheDocument();
    expect(api.mesEnseignants).not.toHaveBeenCalled();
    expect(api.monPlanningEtudiant).toHaveBeenCalledTimes(1);
    expect(api.monPlanningEtudiant).toHaveBeenCalledWith({ date_debut: '2026-11-16', date_fin: '2026-12-06' });
  });

  it('semaine jour par jour, aujourd’hui mis en avant', async () => {
    rendre();
    expect(await screen.findByRole('heading', { name: 'Cette semaine' })).toBeInTheDocument();
    expect(await screen.findAllByText('Pas de cours')).toHaveLength(4);
    const jours = screen.getAllByRole('listitem').filter((li) => li.parentElement.tagName === 'OL');
    expect(jours).toHaveLength(6);   // lundi à samedi, pas de dimanche sans cours
    const aujourdhui = jours.find((li) => li.getAttribute('aria-current') === 'date');
    expect(aujourdhui).toHaveTextContent('Jeu19');
    expect(aujourdhui).toHaveTextContent('08:00 – 10:00');
    expect(screen.getAllByText('Pas de cours')).toHaveLength(4);
    expect(screen.getByRole('link', { name: 'Emploi du temps — Cette semaine' })).toHaveAttribute('href', '/moi/planning');
  });

  it('moyennes d’UE du dernier semestre délibéré, rouge sous 10 seulement', async () => {
    rendre();
    expect(await screen.findByRole('heading', { name: 'Résultats du semestre 1' })).toBeInTheDocument();
    expect(screen.getByText('6,54')).toHaveClass('text-destructive');
    expect(screen.getByText('12,10')).toHaveClass('text-foreground');
    expect(screen.getByRole('link', { name: 'Détail — Résultats du semestre 1' })).toHaveAttribute('href', '/moi/notes');
  });

  it('carte « Prochain cours » : le cours en cours, menant au planning', async () => {
    rendre();
    const lien = (await screen.findByText('En cours')).closest('a');
    expect(lien).toHaveAttribute('href', '/moi/planning');
    expect(lien).toHaveTextContent('Algorithmique 1');
    expect(lien).toHaveTextContent('08:00 – 10:00');
  });

  it('le week-end, une fois les cours finis, montre la semaine suivante', async () => {
    vi.setSystemTime(new Date(2026, 10, 21, 18, 0));
    api.monPlanningEtudiant.mockResolvedValue([seance('2026-11-20', '14:00', '16:00'), seance('2026-11-24', '09:00', '11:00')]);
    rendre();
    expect(await screen.findByRole('heading', { name: 'Semaine prochaine' })).toBeInTheDocument();
    expect(carte('Heures de cours')).toHaveTextContent('2 h');
    expect(screen.getByText('Semaine prochaine, du 23/11')).toBeInTheDocument();
    expect(screen.getByText('Mardi 24 novembre')).toBeInTheDocument();
  });

  it('aucun cours, aucun résultat, aucun dossier', async () => {
    api.monPlanningEtudiant.mockResolvedValue([]);
    api.mesNotes.mockResolvedValue({ inscriptions: [] });
    api.mesFrais.mockResolvedValue([]);
    rendre();
    expect(await screen.findByText('Pas de cours prévu')).toBeInTheDocument();
    expect(carte('Pas de cours prévu')).toHaveAttribute('href', '/moi/planning');
    expect(screen.getByText('Aucun cours prévu cette semaine.')).toBeInTheDocument();
    expect(await screen.findAllByText('Pas encore de résultat délibéré.')).toHaveLength(2);
    expect(screen.getByText('Aucun dossier de frais.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'À faire' })).not.toBeInTheDocument();
  });

  it('résultats masqués : pas de moyenne, message en bandeau', async () => {
    api.mesNotes.mockResolvedValue({ inscriptions: [{ resultats_masques: true, message_resultats: 'Réglez vos frais.', semestres: [
      { semestre: 'S1', deliberee: true, resultat: { moyenne: 6.98, decision: 'AJOURNÉ' }, ues: [] }] }] });
    rendre();
    expect(await screen.findByRole('status')).toHaveTextContent('Réglez vos frais.');
    expect(screen.queryByText('6,98 /20')).not.toBeInTheDocument();
    expect(screen.getAllByText('Résultats masqués.')).toHaveLength(2);
  });

  it('frais en erreur : les autres cartes restent', async () => {
    api.mesFrais.mockRejectedValue(new Error('500'));
    rendre();
    expect((await screen.findAllByText('Donnée indisponible pour le moment.')).length).toBeGreaterThan(0);
    expect(await screen.findByText('6,98 /20')).toBeInTheDocument();
  });

  it('frais : part payée en barre de progression', async () => {
    api.mesFrais.mockResolvedValue([{ ...FRAIS[0], montant_du: 1600000, montant_paye: 400000 }]);
    rendre();
    expect(await screen.findByRole('img', { name: '25 % payés' })).toBeInTheDocument();
  });

  it('mensualité en retard : bandeau d’alerte et carte des frais', async () => {
    api.mesFrais.mockResolvedValue([{ ...FRAIS[0], en_retard: true, montant_en_retard: 150000 }]);
    rendre();
    const alerte = await screen.findByRole('alert');
    expect(alerte).toHaveTextContent(/Mensualité en retard : 150\s000 FCFA à régler\./);
    expect(alerte.querySelector('a')).toHaveAttribute('href', '/moi/frais');
    expect(carte('Reste à payer')).toHaveTextContent(/Mensualité en retard : 150\s000 FCFA/);
  });

  it('échéance dans moins de 15 jours : rappel en bandeau', async () => {
    api.mesFrais.mockResolvedValue([{ ...FRAIS[0], prochaine_echeance: { date_limite: '2026-11-30', montant: 150000, paye: 50000 } }]);
    rendre();
    expect(await screen.findByRole('status')).toHaveTextContent(/Échéance de 100\s000 FCFA avant le 30\/11\/2026\./);
  });
});
