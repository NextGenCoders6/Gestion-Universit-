/**
 * Barre de filtres des listes, repliable : un bouton « Filtres » déplie les champs (recherche, listes
 * déroulantes) sur une grille de quatre colonnes. Repliée par défaut pour laisser la place à la liste,
 * elle s'ouvre d'emblée si un filtre est déjà actif. Dès qu'un filtre est actif, le nombre de lignes
 * retenues et « Effacer les filtres » restent visibles à côté du bouton, même repliée.
 * Sur téléphone : recherche en pleine largeur, listes déroulantes deux par deux.
 */
import { useId, useState } from 'react';
import { ChevronDown, SlidersHorizontal, X } from '@/components/ui/icons';
import { pluriel } from '@/lib/texte';
import { cn } from '@/lib/utils';

export default function BarreFiltres({ children, actifs, nombre, total, onEffacer, mot = 'résultat', className }) {
  const [ouvert, setOuvert] = useState(Boolean(actifs));
  const id = useId();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert((o) => !o)}
          className={cn('inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            actifs ? 'border-primary/40 bg-primary/5 text-primary' : 'border-border bg-card text-foreground hover:bg-muted')}>
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Filtres
          {actifs && <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-5 text-primary-foreground">actifs</span>}
          <ChevronDown className={cn('size-4 transition-transform', ouvert && 'rotate-180')} aria-hidden="true" />
        </button>
        {actifs && (
          <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span><span className="chiffres font-medium text-foreground">{pluriel(nombre, mot)}</span> sur {total}</span>
            <button type="button" onClick={onEffacer}
              className="inline-flex min-h-6 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
              <X className="size-3.5" aria-hidden="true" /> Effacer les filtres
            </button>
          </p>
        )}
      </div>
      {/* `hidden` seul ne suffit pas : la classe `grid` l'emporterait sur le display: none de l'attribut. */}
      <div id={id} hidden={!ouvert} className={cn(ouvert ? 'grid' : 'hidden', 'grid-cols-2 items-end gap-3 lg:grid-cols-4 max-sm:[&>[role=search]]:col-span-2', className)}>
        {children}
      </div>
    </div>
  );
}
