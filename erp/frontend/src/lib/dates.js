/** Dates de l'interface : salutation, date en toutes lettres, ISO local, bornes de semaine (lundi → dimanche). */

export function salutation(date) {
  return date.getHours() < 18 ? 'Bonjour' : 'Bonsoir';
}

export function dateLongue(date) {
  const texte = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** 'YYYY-MM-DD' (date seule de l'API) → « 01/10/2026 » ; vide → tiret. */
export function dateCourte(iso) {
  if (!iso) return '—';
  const [a, m, j] = String(iso).slice(0, 10).split('-');
  return j && m && a ? `${j}/${m}/${a}` : String(iso);
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** 'YYYY-MM' → « octobre 2026 » ; une valeur inattendue est rendue telle quelle. */
export function moisFr(aaaamm) {
  const [a, m] = String(aaaamm ?? '').split('-');
  const nom = MOIS[Number(m) - 1];
  return nom && a ? `${nom} ${a}` : String(aaaamm ?? '');
}

const deuxChiffres = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' en heure locale (toISOString passerait en UTC et pourrait changer de jour). */
export function enIso(date) {
  return `${date.getFullYear()}-${deuxChiffres(date.getMonth() + 1)}-${deuxChiffres(date.getDate())}`;
}

export function bornesSemaine(date) {
  const lundi = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
  const dimanche = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + 6);
  return { debut: enIso(lundi), fin: enIso(dimanche) };
}
