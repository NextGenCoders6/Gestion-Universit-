/**
 * Signature de la marque : bande vert / or / rouge UCCB. Réservée à la page de connexion,
 * au haut de la barre latérale et à l'en-tête du launchpad (docs/identite-visuelle.md).
 */
import { cn } from '@/lib/utils';

export default function BandeTricolore({ className }) {
  return (
    <div aria-hidden="true" className={cn('flex h-[3px]', className)}>
      <span className="flex-1 bg-uccb-vert" />
      <span className="flex-1 bg-uccb-or" />
      <span className="flex-1 bg-uccb-rouge" />
    </div>
  );
}
