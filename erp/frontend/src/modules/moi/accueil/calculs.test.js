import { describe, expect, it } from 'vitest';
import {
  alertesEtudiant, bilanEnseignements, bilanSemaine, creditsAnnee, debutFin, dernierResultat, dossierCourant, echeance, heuresSeances, prochainesSeances, regrouperMutualisees, seancesDeLaSemaine, semaineAffichee,
} from './calculs';

const s = (jour, debut, fin, extra = {}) => ({ id: `${jour}${debut}`, creneau_effectif: { jour, debut, fin }, ...extra });

describe('calculs de l’accueil', () => {
  it('lit le créneau effectif, à défaut la date de la séance', () => {
    expect(debutFin(s('2026-11-25', '08:00', '10:00')).debut).toEqual(new Date(2026, 10, 25, 8, 0));
    expect(debutFin({ date_seance: '2026-11-18', heure_debut: '14:00', heure_fin: '15:30' }).fin)
      .toEqual(new Date(2026, 10, 18, 15, 30));
  });

  it('additionne les heures de cours', () => {
    expect(heuresSeances([s('2026-11-16', '09:00', '11:00'), s('2026-11-17', '14:00', '15:30')])).toBe(3.5);
    expect(heuresSeances([])).toBe(0);
  });

  it('trie les prochaines séances sur le créneau effectif (séance reportée)', () => {
    const reportee = s('2026-11-25', '08:00', '10:00', { date_seance: '2026-11-18', heure_debut: '08:00', heure_fin: '10:00' });
    expect(prochainesSeances([reportee, s('2026-11-24', '09:00', '11:00')], new Date(2026, 10, 21)).map((x) => x.id))
      .toEqual(['2026-11-2409:00', '2026-11-2508:00']);
  });

  it('écarte une séance terminée, garde une séance en cours', () => {
    const seances = [s('2026-11-21', '08:00', '10:00'), s('2026-11-21', '10:00', '12:00')];
    expect(prochainesSeances(seances, new Date(2026, 10, 21, 11)).map((x) => x.id)).toEqual(['2026-11-2110:00']);
  });

  it('garde les 5 premières', () => {
    const seances = Array.from({ length: 8 }, (_, i) => s(`2026-11-2${i + 2}`, '09:00', '10:00'));
    expect(prochainesSeances(seances, new Date(2026, 10, 21))).toHaveLength(5);
  });

  it('donne le dernier semestre délibéré', () => {
    expect(dernierResultat({ inscriptions: [] })).toBeNull();
    expect(dernierResultat(undefined)).toBeNull();
    expect(dernierResultat({ inscriptions: [{ resultats_masques: false, semestres: [
      { semestre: 'S1', deliberee: true, resultat: { moyenne: 6.98, decision: 'AJOURNÉ' } },
      { semestre: 'S2', deliberee: false, resultat: null }] }] }))
      .toEqual({ semestre: 'S1', moyenne: 6.98, decision: 'AJOURNÉ', ues: [] });
    expect(dernierResultat({ inscriptions: [{ resultats_masques: false, semestres: [{ semestre: 'S1', deliberee: false }] }] }))
      .toBeNull();
  });

  it('ne révèle pas des résultats masqués', () => {
    expect(dernierResultat({ inscriptions: [{ resultats_masques: true, message_resultats: 'Réglez vos frais.', semestres: [
      { semestre: 'S1', deliberee: true, resultat: { moyenne: 12, decision: 'ADMIS' } }] }] }))
      .toEqual({ masque: 'Réglez vos frais.' });
  });

  it('choisit le dossier de frais de l’inscription active', () => {
    expect(dossierCourant([{ id: 1, inscription_statut: 'terminee' }, { id: 2, inscription_statut: 'active' }]).id).toBe(2);
    expect(dossierCourant([{ id: 1, inscription_statut: 'terminee' }]).id).toBe(1);
    expect(dossierCourant([])).toBeNull();
    expect(dossierCourant(undefined)).toBeNull();
  });

  it('fait le bilan des enseignements', () => {
    expect(bilanEnseignements([
      { classe: 1, heures_effectuees: 6, heures_prevues: 24 },
      { classe: 1, heures_effectuees: 12, heures_prevues: 48 },
      { classe: 3, heures_effectuees: 4, heures_prevues: 4 },
    ])).toEqual({ faites: 22, prevues: 76, classes: 2 });
    expect(bilanEnseignements([])).toEqual({ faites: 0, prevues: 0, classes: 0 });
  });

  it('regroupe une paire mutualisée de même créneau (même règle que le serveur)', () => {
    const a = s('2026-11-20', '09:00', '11:00', { id: 7, seance_liee: 9, classe_libelle: 'L1 MIP' });
    const b = s('2026-11-20', '09:00', '11:00', { id: 9, seance_liee: 7, classe_libelle: 'L1 INFO' });
    const seule = s('2026-11-21', '09:00', '10:00', { id: 12, seance_liee: null, classe_libelle: 'L2 INFO' });
    const regroupees = regrouperMutualisees([b, a, seule]);
    expect(regroupees.map((x) => x.id)).toEqual([7, 12]);
    expect(regroupees[0].classes).toEqual(['L1 MIP', 'L1 INFO']);
    expect(regroupees[1].classes).toEqual(['L2 INFO']);
    expect(heuresSeances(regroupees)).toBe(3);
  });

  it('garde les deux séances liées si leurs créneaux diffèrent', () => {
    const a = s('2026-11-20', '09:00', '11:00', { id: 7, seance_liee: 9, classe_libelle: 'L1 MIP' });
    const b = s('2026-11-27', '09:00', '11:00', { id: 9, seance_liee: 7, classe_libelle: 'L1 INFO' });
    expect(regrouperMutualisees([a, b]).map((x) => x.id)).toEqual([7, 9]);
  });

  it('cherche le dernier résultat dans les inscriptions précédentes', () => {
    const notes = { inscriptions: [
      { resultats_masques: false, semestres: [{ semestre: 'S1', deliberee: false, resultat: null }] },
      { resultats_masques: false, semestres: [{ semestre: 'S2', deliberee: true, resultat: { moyenne: 11.5, decision: 'ADMIS' } }] },
    ] };
    expect(dernierResultat(notes)).toEqual({ semestre: 'S2', moyenne: 11.5, decision: 'ADMIS', ues: [] });
  });

  it('s’arrête sur une inscription masquée avant de remonter plus loin', () => {
    const notes = { inscriptions: [
      { resultats_masques: false, semestres: [] },
      { resultats_masques: true, message_resultats: 'Réglez vos frais.', semestres: [] },
      { resultats_masques: false, semestres: [{ semestre: 'S2', deliberee: true, resultat: { moyenne: 11.5, decision: 'ADMIS' } }] },
    ] };
    expect(dernierResultat(notes)).toEqual({ masque: 'Réglez vos frais.' });
  });
});

describe('echeance', () => {
  const maintenant = new Date(2026, 10, 19, 9, 30);
  it('dit si le cours est en cours, proche, aujourd’hui, demain ou plus tard', () => {
    expect(echeance(new Date(2026, 10, 19, 8), new Date(2026, 10, 19, 10), maintenant)).toBe('En cours');
    expect(echeance(new Date(2026, 10, 19, 9, 55), new Date(2026, 10, 19, 11), maintenant)).toBe('Dans 25 min');
    expect(echeance(new Date(2026, 10, 19, 14), new Date(2026, 10, 19, 16), maintenant)).toBe('Aujourd’hui');
    expect(echeance(new Date(2026, 10, 20, 8), new Date(2026, 10, 20, 10), maintenant)).toBe('Demain');
    expect(echeance(new Date(2026, 10, 23, 8), new Date(2026, 10, 23, 10), maintenant)).toBe('Lundi 23 novembre');
  });

  it('crédits de l’année : semestres délibérés de l’inscription la plus récente', () => {
    const notes = { inscriptions: [{ resultats_masques: false, semestres: [
      { semestre: 'S1', deliberee: true, resultat: { credits_obtenus: 24, credits_totaux: 30 } },
      { semestre: 'S2', deliberee: true, resultat: { credits_obtenus: 30, credits_totaux: 30 } },
      { semestre: 'S3', deliberee: false, resultat: null }] }] };
    expect(creditsAnnee(notes)).toEqual({ obtenus: 54, totaux: 60, semestres: 2 });
    expect(creditsAnnee({ inscriptions: [{ resultats_masques: true, semestres: notes.inscriptions[0].semestres }] })).toBeNull();
    expect(creditsAnnee({ inscriptions: [] })).toBeNull();
  });

  it('semaine affichée : la suivante le week-end une fois les cours finis', () => {
    const vendredi = s('2026-11-20', '14:00', '16:00');
    const samedi = s('2026-11-21', '09:00', '11:00');
    expect(semaineAffichee(new Date(2026, 10, 19, 10), [vendredi])).toEqual({ lundi: new Date(2026, 10, 16), prochaine: false });
    expect(semaineAffichee(new Date(2026, 10, 21, 8), [samedi])).toEqual({ lundi: new Date(2026, 10, 16), prochaine: false });
    expect(semaineAffichee(new Date(2026, 10, 21, 12), [samedi])).toEqual({ lundi: new Date(2026, 10, 23), prochaine: true });
    expect(semaineAffichee(new Date(2026, 10, 22, 12), [])).toEqual({ lundi: new Date(2026, 10, 23), prochaine: true });
    expect(seancesDeLaSemaine([vendredi, s('2026-11-23', '09:00', '11:00')], new Date(2026, 10, 16))).toEqual([vendredi]);
  });

  it('heures faites sur prévues', () => {
    const seances = [s('2026-11-16', '09:00', '11:00'), s('2026-11-19', '09:00', '11:15')];
    expect(bilanSemaine(seances, new Date(2026, 10, 18, 12))).toEqual({ faites: 2, prevues: 4.5 });
  });

  it('points à traiter : retard, résultats masqués, échéance sous 15 jours', () => {
    const maintenant = new Date(2026, 10, 28, 10);
    const echeance = (date_limite) => ({ en_retard: false, prochaine_echeance: { date_limite, montant: 150000, paye: 0 } });
    expect(alertesEtudiant({ dossier: echeance('2027-01-05'), notes: null, maintenant })).toEqual([]);
    const [proche] = alertesEtudiant({ dossier: echeance('2026-12-05'), notes: null, maintenant });
    expect(proche).toMatchObject({ id: 'echeance', ton: 'warning', lien: '/moi/frais' });
    expect(proche.texte).toMatch(/^Échéance de 150\s000 FCFA avant le 05\/12\/2026\.$/);
    const alertes = alertesEtudiant({
      dossier: { en_retard: true, montant_en_retard: 150000, prochaine_echeance: echeance('2026-12-05').prochaine_echeance },
      notes: { inscriptions: [{ resultats_masques: true, message_resultats: 'Réglez vos frais.' }] },
      maintenant,
    });
    expect(alertes.map((a) => a.id)).toEqual(['retard', 'masques']);
  });
});
