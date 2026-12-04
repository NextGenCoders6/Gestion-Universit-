/**
 * src/components/shared/DataTable.jsx
 * * Composant de tableau générique et réutilisable.
 * Intègre la gestion native des états de chargement (skeletons), d'erreurs,
 * de listes vides, ainsi que les actions de modification et de suppression.
 * * Propulsé par Tailwind CSS et les primitives de shadcn/ui.
 *
 * Sous 768 px, le tableau devient une liste de cartes : une carte par ligne,
 * la colonne principale en titre, les autres en paires libellé / valeur.
 * Une seule des deux vues est rendue (pas de contenu en double pour les
 * lecteurs d'écran).
 */

import React from 'react';
import { Pencil, Trash2, AlertCircle, MoreHorizontal } from '@/components/ui/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { confirmer } from '@/lib/confirmer';
import { cn } from '@/lib/utils';
import { useEcranEtroit } from '@/hooks/useMediaQuery';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const MESSAGE_ERREUR = 'Une erreur est survenue lors du chargement des données.';

export default function DataTable({
  columns = [],
  data = [],
  isLoading = false,
  isError = false,
  onEdit,
  onDelete,
  emptyMessage = "Aucune donnée disponible",
  // Actions en plus de Modifier / Supprimer : [{ libelle, icone, onClick(row) }].
  actionsSupplementaires = [],
  // Regroupe toutes les actions dans un menu « ⋯ » : pour les tableaux
  // étroits, où trois boutons côte à côte finissaient hors de l'écran.
  actionsEnMenu = false,
  libelleLigne = () => 'cette ligne',
  // Clé de la colonne affichée en titre de carte sur mobile (par défaut la première).
  colonnePrincipale,
}) {
  const ecranEtroit = useEcranEtroit();

  // Calcul du nombre total de colonnes (colonnes de données + colonne Actions)
  const hasRowActions = Boolean(onEdit || onDelete || actionsSupplementaires.length);
  const totalColumns = columns.length + (hasRowActions ? 1 : 0);

  /**
   * Gère la confirmation de suppression avant d'exécuter le callback
   */
  const handleDeleteClick = async (row) => {
    const nom = libelleLigne(row);
    const ok = await confirmer({
      titre: nom === 'cette ligne' ? 'Supprimer cet élément ?' : `Supprimer « ${nom} » ?`,
      description: 'Cette action est définitive.',
      libelleConfirmer: 'Supprimer',
      destructif: true,
    });
    if (ok) onDelete?.(row);
  };

  const valeur = (col, row) => (col.render ? col.render(row) : row[col.key]);

  /** Menu « ⋯ » d'une ligne ; `tailleTrigger` : classes de taille du déclencheur. */
  const menuActions = (row, tailleTrigger) => (
    <DropdownMenu>
      {/* Déclencheur Radix stylé en bouton : notre <Button> ne
          transmet pas de ref (React 18), le menu ne saurait
          pas où s'ouvrir. */}
      <DropdownMenuTrigger
        aria-label={`Actions pour ${libelleLigne(row)}`}
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-10 text-muted-foreground hover:text-foreground', tailleTrigger)}
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {actionsSupplementaires.map((action) => {
          const Icone = action.icone;
          return (
            <DropdownMenuItem key={action.libelle} onSelect={() => action.onClick(row)}>
              {Icone && <Icone className="text-muted-foreground" />}
              {action.libelle}
            </DropdownMenuItem>
          );
        })}
        {onEdit && (
          <DropdownMenuItem onSelect={() => onEdit(row)}>
            <Pencil className="text-muted-foreground" />
            Modifier
          </DropdownMenuItem>
        )}
        {onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => handleDeleteClick(row)}>
              <Trash2 />
              Supprimer
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  /** Boutons Modifier / Supprimer ; `hauteur` : classe de hauteur (cible tactile).
   *  `compact` (tableau sur grand écran) : icônes seules, nom complet lu et affiché au survol,
   *  pour ne pas répéter « Modifier Supprimer » sur chaque ligne. */
  const boutonsActions = (row, hauteur, compact = false) => (
    <>
      {onEdit && (
        <Button variant="ghost" size={compact ? 'icon' : 'sm'} className={cn(compact && 'size-8 text-muted-foreground hover:text-foreground', hauteur)}
          onClick={() => onEdit(row)} aria-label={compact ? `Modifier ${libelleLigne(row)}` : undefined} title={compact ? 'Modifier' : undefined}>
          <Pencil className={cn('h-4 w-4', !compact && 'mr-1.5')} />
          {!compact && 'Modifier'}
        </Button>
      )}
      {onDelete && (
        <Button
          variant="ghost"
          size={compact ? 'icon' : 'sm'}
          className={cn('text-destructive hover:text-destructive hover:bg-destructive/10', compact && 'size-8 text-muted-foreground', hauteur)}
          onClick={() => handleDeleteClick(row)}
          aria-label={compact ? `Supprimer ${libelleLigne(row)}` : undefined}
          title={compact ? 'Supprimer' : undefined}
        >
          <Trash2 className={cn('h-4 w-4', !compact && 'mr-1.5')} />
          {!compact && 'Supprimer'}
        </Button>
      )}
    </>
  );

  if (ecranEtroit) {
    const principale = columns.find((c) => c.key === colonnePrincipale) ?? columns[0];
    const autres = columns.filter((c) => c !== principale);
    const etat = isLoading
      ? <div className="space-y-3 p-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-md bg-muted/40" />)}</div>
      : isError
        ? (
          <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-destructive">
            <AlertCircle className="h-5 w-5" />
            <span className="text-sm font-medium">{MESSAGE_ERREUR}</span>
          </div>
        )
        : data.length === 0
          ? <p className="p-8 text-center text-sm font-medium text-muted-foreground">{emptyMessage}</p>
          : null;

    return (
      <div className="carte w-full overflow-hidden">
        {etat ?? (
          <ul className="divide-y divide-border/60">
            {data.map((row, rowIndex) => (
              <li key={row.id || rowIndex} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 text-sm font-medium">{principale && valeur(principale, row)}</div>
                  {hasRowActions && actionsEnMenu && <div className="-mr-2 -mt-2 shrink-0">{menuActions(row, 'size-10')}</div>}
                </div>
                {autres.length > 0 && (
                  <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
                    {autres.map((col) => (
                      <React.Fragment key={col.key}>
                        <dt className="text-muted-foreground">{col.label}</dt>
                        <dd className="min-w-0 break-words text-right">{valeur(col, row)}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                )}
                {hasRowActions && !actionsEnMenu && (
                  <div className="-mx-2 flex flex-wrap justify-end gap-1">{boutonsActions(row, 'h-10')}</div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="carte w-full overflow-hidden">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            {columns.map((col) => (
              <TableHead
                key={col.key}
                className="relative h-11 text-xs font-semibold text-muted-foreground"
              >
                {col.label || <span className="sr-only">{col.libelleMasque ?? 'Sélection'}</span>}
              </TableHead>
            ))}
            {hasRowActions && (
              <TableHead className={cn('relative h-11 text-right text-xs font-semibold text-muted-foreground', actionsEnMenu ? 'w-12' : 'w-[100px]')}>
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>

        <TableBody>
          {/* ÉTAT : CHARGEMENT (5 lignes de Skeletons) */}
          {isLoading && (
            Array.from({ length: 5 }).map((_, index) => (
              <TableRow key={`skeleton-${index}`} className="h-10 animate-pulse bg-muted/10">
                <TableCell colSpan={totalColumns} className="p-2">
                  <div className="h-4 bg-muted/40 rounded w-full" />
                </TableCell>
              </TableRow>
            ))
          )}

          {/* ÉTAT : ERREUR */}
          {!isLoading && isError && (
            <TableRow>
              <TableCell colSpan={totalColumns} className="h-32 text-center">
                <div className="flex flex-col items-center justify-center gap-2 text-destructive">
                  <AlertCircle className="h-5 w-5" />
                  <span className="text-sm font-medium">{MESSAGE_ERREUR}</span>
                </div>
              </TableCell>
            </TableRow>
          )}

          {/* ÉTAT : VIDE */}
          {!isLoading && !isError && data.length === 0 && (
            <TableRow>
              <TableCell colSpan={totalColumns} className="h-32 text-center text-sm text-muted-foreground font-medium">
                {emptyMessage}
              </TableCell>
            </TableRow>
          )}

          {/* ÉTAT : RENDER DES DONNÉES */}
          {!isLoading && !isError && data.length > 0 && (
            data.map((row, rowIndex) => (
              <TableRow
                key={row.id || rowIndex}
                className="group border-b border-border/60 transition-colors last:border-b-0 hover:bg-muted/40"
              >
                {/* Cellules de données */}
                {columns.map((col) => (
                  <TableCell key={`${rowIndex}-${col.key}`} className="py-3.5 text-sm">
                    {valeur(col, row)}
                  </TableCell>
                ))}

                {/* Cellule d'actions — toujours visibles : masqués jusqu'au
                    survol, ils n'apparaissaient jamais sur écran tactile. */}
                {hasRowActions && actionsEnMenu && (
                  <TableCell className="py-2 text-right">{menuActions(row)}</TableCell>
                )}

                {hasRowActions && !actionsEnMenu && (
                  <TableCell className="py-2 text-right whitespace-nowrap space-x-1">
                    {boutonsActions(row, undefined, true)}
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
