/** Filtrage côté navigateur des listes chargées en entier (trajets, bus, tarifs, référentiel…). */

/** Minuscules sans accents : « Étudiant » et « etudiant » se trouvent l'un l'autre. */
export const normaliser = (texte) => String(texte ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Vrai si chaque mot de la recherche figure dans l'une des valeurs (l'ordre des mots est libre). */
export function contient(recherche, ...valeurs) {
  const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return true;
  const texte = normaliser(valeurs.flat(Infinity).filter((v) => v !== null && v !== undefined).join(' '));
  return mots.every((m) => texte.includes(m));
}

/** Options d'un filtre à partir des valeurs présentes dans la liste, triées, sans doublon ni vide.
 *  `valeurDe` peut rendre un tableau (une ligne aux plusieurs rôles apparaît sous chacun). */
export function optionsDistinctes(lignes, valeurDe, libelleDe = (v) => String(v)) {
  const valeurs = new Set();
  for (const l of lignes ?? []) {
    const v = valeurDe(l);
    for (const x of Array.isArray(v) ? v : [v]) if (x !== null && x !== undefined && x !== '') valeurs.add(String(x));
  }
  return [...valeurs]
    .map((valeur) => ({ valeur, libelle: libelleDe(valeur) }))
    .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr', { numeric: true }));
}

/** Vrai si la ligne passe le filtre : filtre vide, ou valeur (ou l'une des valeurs) égale. */
export function egal(choix, valeur) {
  if (!choix) return true;
  return (Array.isArray(valeur) ? valeur : [valeur]).some((v) => String(v) === choix);
}
