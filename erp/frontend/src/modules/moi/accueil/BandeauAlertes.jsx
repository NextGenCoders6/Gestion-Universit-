/** Bandeau « À faire » de l'accueil : un point par ligne (retard de paiement, résultats masqués, échéance
 *  proche) avec un lien vers la page qui permet d'agir. Rien n'est affiché quand tout est en ordre. */
import { Link } from 'react-router-dom';
import { AlertTriangle } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

const TONS = {
  danger: 'border-destructive/25 bg-destructive/5 [&_svg]:text-destructive',
  warning: 'border-warning/30 bg-warning/5 [&_svg]:text-warning',
};

export default function BandeauAlertes({ alertes }) {
  if (!alertes?.length) return null;
  return (
    <section aria-label="À faire" className="space-y-2">
      {alertes.map((a) => (
        <div key={a.id} role={a.ton === 'danger' ? 'alert' : 'status'}
          className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-4 py-3', TONS[a.ton])}>
          <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-sm font-medium text-foreground">{a.texte}</p>
          <Link to={a.lien}
            className="inline-flex min-h-6 items-center gap-0.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
            {a.action}
          </Link>
        </div>
      ))}
    </section>
  );
}
