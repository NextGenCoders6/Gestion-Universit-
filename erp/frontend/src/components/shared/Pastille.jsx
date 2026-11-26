/** Pastille de statut aux tons doux (fond pâle, texte foncé, liseré), lisible en clair comme en sombre. */
import { cn } from '@/lib/utils';
import { TONS } from '@/lib/tons';


export default function Pastille({ ton = 'gris', point = true, className, children }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset', TONS[ton], className)}>
      {point && <span aria-hidden className="size-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}
