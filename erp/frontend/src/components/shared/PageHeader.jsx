/**
 * PageHeader — en-tête commun à toutes les pages : titre, description courte
 * et actions alignées à droite (passées en enfants). Sur téléphone, les actions passent sous le
 * titre et s'étirent pour remplir chaque rangée : pas de boutons de tailles inégales en escalier.
 * Avant lui, chaque page avait son style (titre seul, titre avec icône,
 * marges différentes), ce qui donnait l'impression de changer d'application.
 */
import { cn } from '@/lib/utils';

export default function PageHeader({ titre, description, children, className }) {
  return (
    <header
      className={cn(
        'mb-2 flex flex-col gap-3 sm:flex-row sm:gap-4 sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="titre-page text-balance">{titre}</h1>
        {description && (
          <p className="mt-1.5 max-w-3xl text-sm text-muted-foreground text-pretty">{description}</p>
        )}
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2 *:grow sm:shrink-0 sm:*:grow-0">{children}</div>
      )}
    </header>
  );
}
