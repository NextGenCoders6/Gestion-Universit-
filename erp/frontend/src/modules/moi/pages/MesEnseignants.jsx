/** Trombinoscope : les enseignants de la classe de l'étudiant et leurs enseignements. */
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { BookOpen, CalendarDays, Users } from '@/components/ui/icons';
import EtatRequete from '@/components/shared/EtatRequete';
import PageHeader from '@/components/shared/PageHeader';
import * as api from '../api';

const initiales = (nom) => nom.split(' ').filter(Boolean).slice(0, 2).map((m) => m[0]).join('').toUpperCase();

function Fiche({ e }) {
  return (
    <article className="carte flex flex-col gap-4 p-5">
      <div className="flex items-center gap-4">
        <Avatar className="size-14 text-base">
          {e.photo && <AvatarImage src={e.photo} alt="" />}
          <AvatarFallback>{initiales(e.nom_complet)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-foreground">{e.nom_complet}</h2>
          {e.grade && <p className="text-sm text-muted-foreground">{e.grade}</p>}
        </div>
      </div>
      <div className="border-t border-border pt-4">
        <h3 className="mb-2.5 text-xs font-semibold text-muted-foreground">
          {e.ecs.length > 1 ? `Ses ${e.ecs.length} cours avec vous` : 'Son cours avec vous'}
        </h3>
        <ul className="space-y-2.5">
          {e.ecs.map((x) => (
            <li key={x.id} className="flex items-center gap-3">
              <span className="rounded-lg bg-muted p-2"><BookOpen className="size-4 text-muted-foreground" aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{x.libelle}</p>
                <p className="text-xs text-muted-foreground">{x.code}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export default function MesEnseignants() {
  const enseignants = useQuery({ queryKey: ['moi', 'enseignants'], queryFn: api.mesEnseignants });
  const n = enseignants.data?.length ?? 0;
  return (
    <div className="space-y-4">
      <PageHeader
        titre="Mes enseignants"
        description={n > 0 ? `${n} enseignant${n > 1 ? 's interviennent' : ' intervient'} dans votre classe cette année.` : 'Les enseignants de votre classe cette année.'}
      />
      <EtatRequete requete={enseignants}>
        {(liste) => (liste.length === 0
          ? <p className="text-sm text-muted-foreground">Aucun enseignant affecté pour l’instant.</p>
          : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {liste.map((e) => <Fiche key={e.id} e={e} />)}
              <aside className="flex flex-col gap-3 rounded-2xl bg-primary/10 p-5">
                <Users className="size-7 text-primary" aria-hidden="true" />
                <h2 className="titre-carte text-titre">Une question sur un cours ?</h2>
                <p className="text-sm text-foreground">
                  Adressez-vous à l’enseignant concerné en cours. Pour une absence, une note ou un document administratif,
                  voyez le secrétariat de votre faculté.
                </p>
                <Link to="/moi/planning" className="mt-auto inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
                  <CalendarDays className="size-4" aria-hidden="true" /> Voir mes séances
                </Link>
              </aside>
            </div>
          ))}
      </EtatRequete>
    </div>
  );
}
