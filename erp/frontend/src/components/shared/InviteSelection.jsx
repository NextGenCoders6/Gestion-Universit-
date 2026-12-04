/** Page qui attend une sélection (classe, élément constitutif, semestre…) : au lieu d'un grand vide,
 *  une carte dit quoi choisir et ce qui s'affichera ensuite. */
import { Inbox } from '@/components/ui/icons';

export default function InviteSelection({ titre, children, icone: Icone = Inbox }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
      <span aria-hidden className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Icone className="size-6" />
      </span>
      <p className="titre-carte">{titre}</p>
      {children && <p className="max-w-md text-sm text-muted-foreground text-pretty">{children}</p>}
    </div>
  );
}
