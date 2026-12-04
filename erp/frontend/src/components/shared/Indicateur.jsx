/** Carte indicateur (KPI) : libellé, valeur en grand, détail ; cliquable si `lien`.
 *  Un chiffre se lit seul : `icone` et `ton` sont acceptés pour compatibilité mais plus dessinés. */
import { Link } from 'react-router-dom';
/** « 36 904 500 FCFA » → montant en grand, « FCFA » à côté en petit (le montant ne se coupe plus) ; autre valeur telle quelle. */
function decouper(valeur) {
  if (valeur === null || valeur === undefined) return [['—', false]];
  const m = typeof valeur === 'string' && valeur.match(/^(.*\d)\s?(FCFA)$/);
  return m ? [[m[1], false], [m[2], true]] : [[valeur, false]];
}

export default function Indicateur({ libelle, valeur, detail, lien, enfants }) {
  const contenu = (
    <>
      <p className="text-xs text-muted-foreground sm:text-sm">{libelle}</p>
      <p className="chiffres mt-2 flex flex-wrap items-baseline gap-x-1.5 text-xl font-semibold leading-tight text-foreground sm:text-[28px]">
        {decouper(valeur).map(([texte, unite], i) => (unite
          ? <span key={i} className="text-sm font-medium text-muted-foreground sm:text-base">{texte}</span>
          : <span key={i} className="whitespace-nowrap">{texte}</span>))}
      </p>
      {detail && <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{detail}</p>}
      {enfants}
    </>
  );
  return lien
    ? <Link to={lien} className="carte-interactive block p-4 sm:p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">{contenu}</Link>
    : <div className="carte p-4 sm:p-5">{contenu}</div>;
}
