/**
 * Version téléphone des tableaux à colonnes : une ligne par élément, le libellé et son montant
 * sur la même rangée, les détails dessous, les actions en bas à droite. Les pages l'affichent
 * à la place du tableau quand `useEcranEtroit()` est vrai, pour ne jamais faire défiler
 * horizontalement un montant ou un bouton hors de l'écran.
 */
import { cn } from '@/lib/utils';

export function ListeMobile({ children, vide, className, pied }) {
  const elements = [children].flat(Infinity).filter(Boolean);
  return (
    <div className={cn('carte overflow-hidden', className)}>
      {elements.length === 0
        ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">{vide}</p>
        : <ul className="divide-y divide-border">{children}</ul>}
      {pied && elements.length > 0 && <div className="border-t border-border bg-muted/30 px-4 py-2.5 text-sm font-semibold">{pied}</div>}
    </div>
  );
}

export function LigneMobile({ titre, sousTitre, montant, details, actions, annule, children }) {
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className={cn('text-sm font-medium text-foreground', annule && 'text-muted-foreground line-through')}>{titre}</div>
          {sousTitre && <div className="mt-0.5 text-xs text-muted-foreground">{sousTitre}</div>}
        </div>
        {montant && <div className={cn('chiffres shrink-0 text-right text-sm font-semibold', annule && 'text-muted-foreground line-through')}>{montant}</div>}
      </div>
      {(details || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {details && <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">{details}</div>}
          {actions && <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </li>
  );
}
