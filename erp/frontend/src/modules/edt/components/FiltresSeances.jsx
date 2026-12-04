/**
 * Filtres des emplois du temps (Mon espace) : matière (EC), type de séance et, selon le profil,
 * enseignant (étudiant) ou classe (enseignant). Les options viennent des séances de la période
 * affichée ; un choix fait sur une autre semaine reste proposé pour pouvoir l'effacer.
 */
import BarreFiltres from '@/components/shared/BarreFiltres';
import Selecteur from '@/components/shared/Selecteur';
import { optionsDistinctes } from '@/lib/filtrer';
import { filtrerSeances } from '../lib/filtresSeances';
import SelecteurClasse from '@/components/shared/SelecteurClasse';
import { classesDepuisLibelles } from '@/lib/classe';

const LIBELLES_TYPE = { CM: 'Cours magistral (CM)', TD: 'Travaux dirigés (TD)', TP: 'Travaux pratiques (TP)' };

/** Options tirées des séances, plus le choix courant s'il n'y figure plus (autre semaine). */
function options(seances, valeurDe, libelleDe, choix) {
  const liste = optionsDistinctes(seances, valeurDe, libelleDe);
  return choix && !liste.some((o) => o.valeur === choix) ? [...liste, { valeur: choix, libelle: libelleDe(choix) }] : liste;
}

/**
 * @param {{ seances: Array, filtres: ReturnType<import('@/hooks/useFiltres').useFiltres>,
 *   par: 'enseignant' | 'classe' }} props
 */
export default function FiltresSeances({ seances, filtres, par = 'enseignant' }) {
  const { valeurs, changer, effacer, actifs } = filtres;
  const libelleEc = (code) => {
    const s = (seances ?? []).find((x) => x.ec_code === code);
    return s?.ec_libelle ? `${s.ec_libelle} (${code})` : code;
  };
  const retenues = filtrerSeances(seances, valeurs);
  return (
    <BarreFiltres actifs={actifs} nombre={retenues.length} total={(seances ?? []).length} onEffacer={effacer} mot="séance">
      <Selecteur id="filtre-ec" label="Matière" vide="Toutes" className="sm:col-span-2" valeur={valeurs.ec} onChange={changer('ec')}
        options={options(seances, (s) => s.ec_code, libelleEc, valeurs.ec)} />
      <Selecteur id="filtre-type-seance" label="Type" vide="Tous" valeur={valeurs.type} onChange={changer('type')}
        options={options(seances, (s) => s.type_seance, (t) => LIBELLES_TYPE[t] ?? t, valeurs.type)} />
      {par === 'enseignant' ? (
        <Selecteur id="filtre-enseignant" label="Enseignant" vide="Tous" valeur={valeurs.enseignant} onChange={changer('enseignant')}
          options={options(seances, (s) => s.enseignant_nom, (n) => n, valeurs.enseignant)} />
      ) : (
        <SelecteurClasse id="filtre-classe" optionToutes="Toutes les classes" valeur={valeurs.classe} onChange={changer('classe')}
          classes={classesDepuisLibelles([...(seances ?? []).map((s) => s.classe_libelle), valeurs.classe])} />
      )}
    </BarreFiltres>
  );
}
