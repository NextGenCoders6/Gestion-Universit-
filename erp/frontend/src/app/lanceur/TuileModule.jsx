/** Tuile du launchpad : en tête, l'icône du module sur une pastille teintée de sa couleur, puis le titre ;
 *  en bas, le chiffre suivi de ce qu'il compte, lus d'un seul tenant (« 62 étudiants inscrits ») ;
 *  sous un filet, la ligne de détail.
 *  Ton alerte : chiffre et détail en --warning (foncé en clair, ≈ 5:1 sur blanc) et une icône d'alerte devant le
 *  détail, pour que l'alerte ne repose pas sur la seule couleur. */
import { Link } from 'react-router-dom';
import { AlertTriangle } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

const nombre = (v) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

const GRIS = 'chiffre-tuile text-muted-foreground';

/** Chiffre de la tuile : « … » en chargement, « — » sans valeur, rien si la tuile n'a pas de chiffre. */
function Chiffre({ valeur, unite, alerte, chargement }) {
  if (chargement) return <span className={GRIS}>…</span>;
  if (valeur === undefined) return null;
  if (valeur === null) return <span className={GRIS}>—</span>;
  return (
    <span className="flex items-baseline gap-1.5">
      <span className={cn('chiffre-tuile', alerte ? 'text-warning' : 'text-foreground')}>{nombre(valeur)}</span>
      {unite && <span className="text-sm font-semibold text-muted-foreground">{unite}</span>}
    </span>
  );
}

/** Pastille d'icône teintée de la couleur du module (triplet HSL), lisible en clair comme en sombre. */
export function PastilleIcone({ icone: Icone, couleur, className }) {
  if (!Icone) return null;
  return (
    <span aria-hidden className={cn('flex size-10 shrink-0 items-center justify-center rounded-[10px]', className)}
      style={couleur ? { backgroundColor: `hsl(${couleur} / 0.12)`, color: `hsl(${couleur})` } : undefined}>
      <Icone className="size-5" />
    </span>
  );
}

export default function TuileModule({ titre, sousTitre, valeur, unite, detail, ton = 'normal', icone, couleur, to, chargement }) {
  const alerte = ton === 'alerte';
  return (
    <Link
      to={to}
      className="flex min-h-[10rem] w-full flex-col rounded-xl border border-border bg-card p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[11rem] sm:p-[18px]"
    >
      <span className="flex items-center gap-3">
        <PastilleIcone icone={icone} couleur={couleur} className="dark:brightness-125" />
        <span className="min-w-0 text-[15px] font-semibold leading-tight text-foreground">{titre}</span>
      </span>
      <span className="mt-auto block pt-5">
        <Chiffre valeur={valeur} unite={unite} alerte={alerte} chargement={chargement} />
        {sousTitre && <span className="mt-1.5 block text-[13px] leading-snug text-muted-foreground">{sousTitre}</span>}
      </span>
      {detail && (
        <span className={cn('mt-3 flex items-start gap-1.5 border-t border-border/70 pt-2.5 text-xs leading-snug',
          alerte ? 'font-semibold text-warning' : 'text-muted-foreground')}>
          {alerte && <AlertTriangle aria-hidden className="mt-px size-3.5 shrink-0" />}
          <span className={alerte ? 'text-warning' : undefined}>{detail}</span>
        </span>
      )}
    </Link>
  );
}
