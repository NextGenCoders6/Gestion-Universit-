/**
 * Formats de saisie des dates, heures et mois, à la française, quelle que soit la langue du navigateur
 * (un <input type="date"> natif suit la langue du navigateur : « mm/dd/yyyy » sur un Chrome anglais).
 * La valeur échangée avec les formulaires reste celle du champ natif : ISO (« 2026-11-28 »,
 * « 14:30 », « 2026-11 ») ; seul l'affichage passe en « 28/11/2026 », « 14:30 », « 11/2026 ».
 */

const deux = (n) => String(n).padStart(2, '0');

/** Groupes de chiffres et séparateur de chaque type, pour le masque de saisie. */
export const FORMATS = {
  date: { groupes: [2, 2, 4], separateur: '/', masque: 'jj/mm/aaaa' },
  time: { groupes: [2, 2], separateur: ':', masque: 'hh:mm' },
  month: { groupes: [2, 4], separateur: '/', masque: 'mm/aaaa' },
};

const ISO = {
  date: /^(\d{4})-(\d{2})-(\d{2})$/,
  time: /^(\d{2}):(\d{2})(?::\d{2})?$/,
  month: /^(\d{4})-(\d{2})$/,
};

/** Valeur ISO → texte affiché ; une valeur vide ou illisible donne une chaîne vide. */
export function depuisIso(type, iso) {
  const m = ISO[type]?.exec(iso ?? '');
  if (!m) return '';
  if (type === 'date') return `${m[3]}/${m[2]}/${m[1]}`;
  if (type === 'time') return `${m[1]}:${m[2]}`;
  return `${m[2]}/${m[1]}`;
}

/** Valeur ISO collée telle quelle (« 2026-11-28 ») : on la reconnaît et on la garde. */
export function isoDirecte(type, texte) {
  return ISO[type]?.test(texte) ? texte.slice(0, type === 'time' ? 5 : texte.length) : null;
}

/** Ne garde que les chiffres et pose les séparateurs à mesure de la frappe (« 2811 » → « 28/11/ »).
 *  `precedent` (texte avant la frappe) : en effaçant, on ne rajoute pas le séparateur qu'on vient d'ôter. */
export function masquer(type, texte, precedent = '') {
  const { groupes, separateur } = FORMATS[type];
  const chiffres = texte.replace(/\D/g, '').slice(0, groupes.reduce((a, b) => a + b, 0));
  const morceaux = [];
  let i = 0;
  for (const taille of groupes) {
    if (i >= chiffres.length) break;
    morceaux.push(chiffres.slice(i, i + taille));
    i += taille;
  }
  const resultat = morceaux.join(separateur);
  const dernier = morceaux.length - 1;
  const groupeComplet = dernier >= 0 && morceaux[dernier].length === groupes[dernier];
  const enAvant = texte.length > precedent.length;
  return enAvant && groupeComplet && dernier < groupes.length - 1 ? resultat + separateur : resultat;
}

/** Texte affiché complet et valide → valeur ISO ; incomplet ou impossible (31/02) → null. */
export function versIso(type, texte) {
  if (type === 'date') {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texte);
    if (!m) return null;
    const [j, mo, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const d = new Date(a, mo - 1, j);
    if (d.getFullYear() !== a || d.getMonth() !== mo - 1 || d.getDate() !== j) return null;
    return `${a}-${deux(mo)}-${deux(j)}`;
  }
  if (type === 'time') {
    const m = /^(\d{2}):(\d{2})$/.exec(texte);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
    return texte;
  }
  const m = /^(\d{2})\/(\d{4})$/.exec(texte);
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return null;
  return `${m[2]}-${m[1]}`;
}
