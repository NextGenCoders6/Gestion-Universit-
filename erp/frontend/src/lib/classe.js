/** Libellés et listes de classes, partagés par tous les modules. */

const SUFFIXE_ANNEE = /\s+—\s+(\d{4}-\d{4})$/;

/** « L1 MIP — 2026-2027 » → « L1 MIP » : dans une liste de l'année en cours, l'année est déjà
 *  dans la barre du haut ; la répéter sur chaque ligne n'apporte rien. Valeur vide rendue telle quelle. */
export const classeCourte = (libelle) => (libelle ? String(libelle).replace(SUFFIXE_ANNEE, '') : libelle);

/** Année d'une classe : son champ `annee_libelle`, sinon celle écrite en fin de libellé. */
const anneeDe = (c) => c.annee_libelle ?? String(c.libelle ?? '').match(SUFFIXE_ANNEE)?.[1] ?? null;

/**
 * Classes pour une liste déroulante : nom court (« L1 MIP »), triées par niveau puis par nom.
 * Quand plusieurs années se mélangent (année en cours, suivante, archivées), chaque option porte un
 * `groupe` (« Année 2026-2027 (en cours) ») : années ouvertes d'abord, de la plus ancienne à la plus
 * récente, puis les archivées, récentes d'abord. Une seule année : pas de groupe, la liste reste simple.
 *
 * @param {Array<{id, libelle, annee_libelle?, archivee?}>} classes
 * @param {string} [anneeCourante] libellé de l'année en cours (marquée « en cours »)
 * @param {{ valeur?: (c) => string }} [options] valeur de l'option (par défaut l'identifiant)
 */
export function optionsClasses(classes = [], anneeCourante, { valeur = (c) => String(c.id) } = {}) {
  const liste = classes ?? [];
  const annees = new Set(liste.map(anneeDe));
  const grouper = annees.size > 1;
  const ordreAnnee = (a, b) => (a.archivee
    ? (anneeDe(b) ?? '').localeCompare(anneeDe(a) ?? '')
    : (anneeDe(a) ?? '').localeCompare(anneeDe(b) ?? ''));
  return [...liste]
    .sort((a, b) => Number(Boolean(a.archivee)) - Number(Boolean(b.archivee))
      || ordreAnnee(a, b)
      || classeCourte(a.libelle).localeCompare(classeCourte(b.libelle), 'fr', { numeric: true }))
    .map((c) => {
      const annee = anneeDe(c);
      return {
        valeur: valeur(c),
        libelle: classeCourte(c.libelle),
        groupe: grouper && annee
          ? `Année ${annee}${annee === anneeCourante ? ' (en cours)' : c.archivee ? ' (archivée)' : ''}`
          : undefined,
      };
    });
}

/** Libellés de classe distincts (filtres tirés des lignes d'une liste) en options triées et courtes ;
 *  la valeur reste le libellé complet, celui qu'on compare aux lignes. */
export const optionsLibellesClasses = (libelles, anneeCourante) => optionsClasses(
  [...new Set((libelles ?? []).filter(Boolean))].map((l) => ({ id: l, libelle: l })), anneeCourante, { valeur: (c) => c.id },
);

/** Libellés de classe distincts (filtres tirés des lignes d'une liste) → classes pour SelecteurClasse :
 *  l'identifiant est le libellé complet, celui qu'on compare aux lignes. */
export const classesDepuisLibelles = (libelles) => [...new Set((libelles ?? []).filter(Boolean))].map((l) => ({ id: l, libelle: l }));
