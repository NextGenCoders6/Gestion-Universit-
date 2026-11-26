/**
 * Signature de la marque : bande vert / or / rouge UCCB. Réservée à la page de connexion,
 * au haut de la barre latérale et à l'en-tête du launchpad (docs/identite-visuelle.md).
 */
import { cn } from '@/lib/utils';

/** surFonce : vert éclairci, pour rester visible sur le vert foncé de la barre latérale. */
export default function BandeTricolore({ className, surFonce = false }) {
  return (
    <div aria-hidden="true" className={cn('flex h-[3px]', className)}>
      <span className={cn('flex-1', surFonce ? 'bg-uccb-vert-clair' : 'bg-uccb-vert')} />
      <span className="flex-1 bg-uccb-or" />
      <span className="flex-1 bg-uccb-rouge" />
    </div>
  );
}
