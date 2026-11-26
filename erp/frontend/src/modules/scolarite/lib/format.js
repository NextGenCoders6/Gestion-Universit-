/** Mise en forme des notes et résultats. */
export const note = (v) => (v === null || v === undefined ? '—' : Number(v).toFixed(2).replace('.', ','));

export const couleurDecision = (decision) => (decision === 'ADMIS'
  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300'
  : 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15 dark:bg-red-500/10 dark:text-red-300');

export const STATUTS_ETUDIANT = [
  { valeur: 'actif', libelle: 'Actif' },
  { valeur: 'diplome', libelle: 'Diplômé' },
  { valeur: 'abandonne', libelle: 'Abandonné' },
];

/** Options du filtre Classe : années ouvertes d'abord, de la plus ancienne (l'année en cours) à la suivante, archives à la fin. */
export const optionsClasses = (classes = []) => [...classes]
  .sort((a, b) => Number(Boolean(a.archivee)) - Number(Boolean(b.archivee))
    || (a.annee_libelle ?? '').localeCompare(b.annee_libelle ?? '')
    || a.libelle.localeCompare(b.libelle, 'fr'))
  .map((c) => ({ valeur: String(c.id), libelle: c.libelle }));

/** Contrôle d'une cellule de note avant l'envoi : vide accepté, virgule décimale, 0 à 20. */
export function erreurNote(texte) {
  const t = String(texte ?? '').trim();
  if (!t) return null;
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 20 ? null : 'Note entre 0 et 20.';
}
