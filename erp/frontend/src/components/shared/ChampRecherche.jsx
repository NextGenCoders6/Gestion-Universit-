/**
 * Champ de recherche des listes : la loupe est dans le champ (la recherche part pendant la frappe,
 * Entrée la lance tout de suite), à la hauteur commune des filtres (40 px).
 */
import { Input } from '@/components/ui/input';
import { Search } from '@/components/ui/icons';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export default function ChampRecherche({ id, label = 'Rechercher', valeur, onChange, onValider, placeholder, className }) {
  return (
    <form role="search" className={cn('space-y-1.5', className)} onSubmit={(e) => { e.preventDefault(); onValider?.(); }}>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input id={id} className="h-10 pl-9" placeholder={placeholder} value={valeur} onChange={(e) => onChange(e.target.value)} />
      </div>
    </form>
  );
}
