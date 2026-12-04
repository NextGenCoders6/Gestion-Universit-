/** Liste « Derniers résultats » de l'accueil étudiant : moyenne de chaque UE du dernier semestre délibéré.
 *  Comme sur la page Notes, seule une moyenne sous 10 passe en rouge. */
import { cn } from '@/lib/utils';

const note = (v) => (v === null || v === undefined ? '—' : Number(v).toFixed(2).replace('.', ','));

export default function DerniersResultats({ ues }) {
  return (
    <ul className="divide-y divide-border">
      {ues.map((u) => (
        <li key={u.id} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{u.libelle}</p>
            <p className="truncate text-xs text-muted-foreground">{u.code}</p>
          </div>
          <p className={cn('chiffres shrink-0 font-semibold',
            u.moyenne_ue !== null && u.moyenne_ue !== undefined && Number(u.moyenne_ue) < 10 ? 'text-destructive' : 'text-foreground')}>
            {note(u.moyenne_ue)}
          </p>
        </li>
      ))}
    </ul>
  );
}
