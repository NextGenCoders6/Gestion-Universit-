/** Options d'une liste déroulante, regroupées par `groupe` (balises optgroup) dans l'ordre d'arrivée ;
 *  les options sans groupe restent à plat. */
export default function OptionsGroupees({ options = [] }) {
  const parGroupe = new Map();
  for (const o of options) {
    const cle = o.groupe ?? '';
    if (!parGroupe.has(cle)) parGroupe.set(cle, []);
    parGroupe.get(cle).push(o);
  }
  const option = (o) => <option key={o.valeur} value={o.valeur}>{o.libelle}</option>;
  return [...parGroupe.entries()].map(([groupe, liste]) => (groupe
    ? <optgroup key={groupe} label={groupe}>{liste.map(option)}</optgroup>
    : liste.map(option)));
}
