/** Les enseignants de la classe de l'étudiant : une fiche par enseignant (initiales, grade, cours qu'il assure),
 *  puis une note discrète sur qui contacter. */
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import AvatarInitiales from '@/components/shared/AvatarInitiales';
import { CalendarDays, Info } from '@/components/ui/icons';
import EtatRequete from '@/components/shared/EtatRequete';
import PageHeader from '@/components/shared/PageHeader';
import { pluriel } from '@/lib/texte';
import * as api from '../api';

function Fiche({ e }) {
  return (
    <article className="carte flex flex-col p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <AvatarInitiales nom={e.nom_complet} photo={e.photo} taille="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold text-foreground">{e.nom_complet}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{e.grade || 'Enseignant'}</p>
        </div>
      </div>
      <h3 className="mt-6 text-xs font-medium text-muted-foreground">{e.ecs.length > 1 ? `${e.ecs.length} cours dans votre classe` : 'Cours dans votre classe'}</h3>
      <ul className="mt-2 divide-y divide-border">
        {e.ecs.map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0 text-sm font-medium text-foreground">{x.libelle}</span>
            <span className="chiffres shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{x.code}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function MesEnseignants() {
  const enseignants = useQuery({ queryKey: ['moi', 'enseignants'], queryFn: api.mesEnseignants });
  const n = enseignants.data?.length ?? 0;
  return (
    <div className="space-y-6">
      <PageHeader
        titre="Enseignants"
        description={n > 0
          ? `${pluriel(n, 'enseignant')} ${n > 1 ? 'interviennent' : 'intervient'} dans votre classe cette année.`
          : 'Les enseignants de votre classe cette année.'}
      />
      <EtatRequete requete={enseignants}>
        {(liste) => (liste.length === 0
          ? <p className="text-sm text-muted-foreground">Aucun enseignant affecté pour l’instant.</p>
          : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {liste.map((e) => <Fiche key={e.id} e={e} />)}
              </div>
              <aside className="flex flex-col gap-3 rounded-xl border border-border bg-card/60 px-5 py-4 sm:flex-row sm:items-center sm:gap-4">
                <Info className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <p className="flex-1 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Une question sur un cours ?</span>{' '}
                  Adressez-vous à l’enseignant en cours. Pour une absence, une note ou un document administratif,
                  voyez le secrétariat de votre faculté.
                </p>
                <Link to="/moi/planning" className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-primary hover:underline">
                  <CalendarDays className="size-4" aria-hidden="true" /> Emploi du temps
                </Link>
              </aside>
            </>
          ))}
      </EtatRequete>
    </div>
  );
}
