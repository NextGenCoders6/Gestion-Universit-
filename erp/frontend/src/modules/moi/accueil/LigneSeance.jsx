/** Une séance dans les listes de l'accueil : case du jour (jour court et quantième), élément constitutif,
 *  détail (enseignant ou classe), puis les heures. */
import { debutFin } from './calculs';

const jourCourt = (date) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date).replace('.', '');
const heure = (date) => date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export default function LigneSeance({ seance, detail }) {
  const { debut, fin } = debutFin(seance);
  return (
    <li className="flex items-center gap-3.5 py-3">
      <div className="flex w-12 shrink-0 flex-col items-center rounded-[10px] bg-accent py-1.5 leading-tight">
        <span className="text-[11px] font-semibold uppercase text-muted-foreground">{jourCourt(debut)}</span>
        <span className="chiffres text-lg font-semibold text-titre">{debut.getDate()}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-foreground">{seance.ec_code} — {seance.ec_libelle}</p>
        {detail && <p className="truncate text-xs text-muted-foreground">{detail}</p>}
      </div>
      <p className="chiffres shrink-0 text-[13px] font-medium text-muted-foreground">{heure(debut)} – {heure(fin)}</p>
    </li>
  );
}
