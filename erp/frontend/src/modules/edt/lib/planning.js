/** Conversion séances ↔ événements du calendrier, et déplacement par glisser-déposer. */
import { erreursServeur } from '@/lib/erreurs';

const DEPLACABLES = new Set(['brouillon', 'Confirmée']);
const deux = (n) => String(n).padStart(2, '0');

/** Date locale AAAA-MM-JJ (sans passer par UTC). */
export const enIso = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
export const enHeure = (d) => `${deux(d.getHours())}:${deux(d.getMinutes())}`;

export function evenementsDepuisSeances(seances = [], { modifiable = false } = {}) {
  return seances.map((s) => {
    const { jour, debut, fin } = s.creneau_effectif;
    return {
      id: String(s.id),
      title: `${s.ec_code} — ${s.classe_libelle}`,
      start: `${jour}T${debut}`,
      end: `${jour}T${fin}`,
      startEditable: modifiable && DEPLACABLES.has(s.statut),
      durationEditable: false,
      extendedProps: { ...s, heure_debut: debut, heure_fin: fin, is_mutualise: Boolean(s.seance_liee) },
    };
  });
}

/**
 * Place d'une séance dans la grille, calée sur les lignes d'heure : début ramené à l'heure pleine,
 * durée arrondie à l'heure (1 h au moins). Une séance 9 h – 11 h 15 occupe les lignes 9 h – 11 h,
 * 11 h 15 – 13 h 15 occupe 11 h – 13 h. Les heures réelles restent dans extendedProps (affichées
 * sur la carte) ; une séance déplaçable garde sa place exacte, le glisser-déposer en dépend.
 */
export function calerSurHeures(evenement) {
  if (evenement.startEditable) return evenement;
  const debut = new Date(evenement.start);
  const fin = new Date(evenement.end);
  if (Number.isNaN(debut.getTime()) || Number.isNaN(fin.getTime())) return evenement;
  const heures = Math.max(1, Math.round((fin - debut) / 3600000));
  const cale = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate(), debut.getHours());
  const jusqua = new Date(cale.getTime() + heures * 3600000);
  return { ...evenement, start: cale, end: jusqua };
}

/**
 * Enregistre le nouveau créneau d'une séance déplacée. En cas de refus, la
 * séance revient à sa place et le message du serveur est affiché.
 */
export async function deplacerSeance(info, { modifier, notifier }) {
  const { event } = info;
  try {
    await modifier(event.id, {
      date_seance: enIso(event.start),
      heure_debut: enHeure(event.start),
      heure_fin: enHeure(event.end),
    });
    return true;
  } catch (error) {
    info.revert();
    const { champs, global } = erreursServeur(error);
    notifier({
      title: 'Déplacement refusé',
      description: Object.values(champs)[0] ?? global,
      variant: 'destructive',
    });
    return false;
  }
}

/** Lundi et samedi de la semaine d'une date (bornes de requête). */
export function bornesSemaine(date = new Date()) {
  const lundi = new Date(date);
  lundi.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  const samedi = new Date(lundi);
  samedi.setDate(lundi.getDate() + 5);
  return { debut: enIso(lundi), fin: enIso(samedi) };
}

/** « 2026-10-05 » → « 05/10/2026 ». */
export const jjmmaaaa = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

/** Vue du planning selon la largeur : un jour sous 768 px (six colonnes y seraient illisibles), la semaine au-delà. */
export function vuePlanning(largeur) {
  return largeur < 768 ? 'timeGridDay' : 'timeGridWeek';
}
