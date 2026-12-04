/**
 * Liste déroulante commune : un <select> natif (clavier, mobile, lecteurs d'écran), habillé comme
 * les champs de saisie — même hauteur (40 px), même bordure, même anneau de focus — avec sa propre
 * flèche au lieu de celle du navigateur. La liste ouverte est habillée en CSS (`.liste-deroulante`,
 * index.css) là où le navigateur le permet. `compacte` : 32 px, pour les listes dans un tableau.
 */
import { forwardRef } from 'react';
import { ChevronDown } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

const ListeDeroulante = forwardRef(function ListeDeroulante({ className, compacte = false, children, ...props }, ref) {
  return (
    <div className={cn('relative', className)}>
      <select
        ref={ref}
        className={cn(
          'liste-deroulante w-full appearance-none rounded-lg border border-input bg-card pl-3 pr-9 text-sm text-foreground outline-none transition-colors',
          'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
          'aria-invalid:border-destructive',
          compacte ? 'h-8' : 'h-10',
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
});

export default ListeDeroulante;
