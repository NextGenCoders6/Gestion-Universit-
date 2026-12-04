/** Frise « Cette semaine » de l'accueil étudiant : une ligne par jour du lundi au samedi (le dimanche
 *  seulement s'il porte un cours), les cours du jour en pastilles à liseré du type (CM, TD, TP).
 *  Aujourd'hui est mis en avant, les cours terminés sont estompés. */
import { cn } from '@/lib/utils';
import { SEANCE_COLORS } from '@/modules/edt/lib/constantes';
import { debutFin } from './calculs';

const jourCourt = (date) => {
  const t = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date).replace('.', '');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const heure = (date) => date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export default function FriseSemaine({ seances, lundi, maintenant }) {
  const jours = Array.from({ length: 7 }, (_, i) => new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + i));
  const parJour = jours.map((jour) => (seances ?? [])
    .map((s) => ({ s, ...debutFin(s) }))
    .filter(({ debut }) => debut.toDateString() === jour.toDateString())
    .sort((a, b) => a.debut - b.debut));
  const visibles = jours.map((jour, i) => ({ jour, cours: parJour[i] })).filter((x, i) => i < 6 || x.cours.length > 0);

  return (
    <ol className="divide-y divide-border">
      {visibles.map(({ jour, cours }) => {
        const aujourdhui = jour.toDateString() === maintenant.toDateString();
        return (
          <li key={jour.toISOString()} className="flex items-start gap-4 py-3" aria-current={aujourdhui ? 'date' : undefined}>
            <div className={cn('flex w-14 shrink-0 flex-col items-center rounded-[10px] py-1.5 leading-tight',
              aujourdhui ? 'bg-primary text-primary-foreground' : 'bg-accent')}>
              <span className={cn('text-[11px] font-semibold', aujourdhui ? '' : 'text-muted-foreground')}>{jourCourt(jour)}</span>
              <span className={cn('chiffres text-lg font-semibold', aujourdhui ? '' : 'text-titre')}>{jour.getDate()}</span>
            </div>
            {cours.length === 0 ? (
              <p className="self-center text-sm text-muted-foreground">Pas de cours</p>
            ) : (
              <ul className="flex min-w-0 flex-1 flex-wrap gap-2">
                {cours.map(({ s, debut, fin }) => {
                  const style = SEANCE_COLORS[s.type_seance];
                  const fini = fin <= maintenant;
                  const annule = s.statut === 'Annulée';
                  return (
                    <li key={s.id}
                      className={cn('min-w-0 max-w-full rounded-lg border border-l-[3px] px-3 py-1.5',
                        style ? `${style.bg} ${style.border} ${style.barre}` : 'border-border border-l-border bg-muted',
                        (fini || annule) && 'opacity-60')}>
                      <p className="chiffres text-[11px] font-medium text-muted-foreground">
                        {s.type_seance && <span className={cn('mr-1.5 font-semibold', style?.text)}>{s.type_seance}</span>}
                        {heure(debut)} – {heure(fin)}
                        {annule && <span className="ml-1.5 text-destructive">Annulée</span>}
                      </p>
                      <p className={cn('truncate text-sm font-medium text-foreground', annule && 'line-through')}>{s.ec_libelle}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
