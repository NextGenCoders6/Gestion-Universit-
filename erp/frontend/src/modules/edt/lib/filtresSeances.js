/** Filtres des emplois du temps de Mon espace : matière (EC), type, enseignant ou classe. */

export const FILTRES_SEANCES = { ec: '', type: '', enseignant: '', classe: '' };

/** Séances retenues par les filtres. */
export function filtrerSeances(seances, { ec, type, enseignant, classe }) {
  return (seances ?? []).filter((s) => (!ec || s.ec_code === ec) && (!type || s.type_seance === type)
    && (!enseignant || s.enseignant_nom === enseignant) && (!classe || s.classe_libelle === classe));
}
