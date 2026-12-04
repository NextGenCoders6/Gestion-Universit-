/** Planning de l'étudiant : vue liste par jour (par défaut, lisible sur mobile) ou grille de la semaine. */
import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import PageHeader from '@/components/shared/PageHeader';
import AgendaSemaine from '@/modules/edt/components/AgendaSemaine';
import PlanningGrid from '@/modules/edt/components/PlanningGrid';
import { lundiDe, plusJours } from '@/modules/edt/lib/semaine';
import FiltresSeances from '@/modules/edt/components/FiltresSeances';
import SeanceDetailsDialog from '@/modules/edt/components/SeanceDetailsDialog';
import { FILTRES_SEANCES, filtrerSeances } from '@/modules/edt/lib/filtresSeances';
import { useFiltres } from '@/hooks/useFiltres';
import { enIso, evenementsDepuisSeances } from '@/modules/edt/lib/planning';
import { cn } from '@/lib/utils';
import * as api from '../api';

function VueListe({ onOuvrir, filtres }) {
  const [lundi, setLundi] = useState(() => lundiDe(new Date()));
  const params = { date_debut: enIso(lundi), date_fin: enIso(plusJours(lundi, 6)) };
  const seances = useQuery({ queryKey: ['moi', 'planning-etudiant', params], queryFn: () => api.monPlanningEtudiant(params) });
  return (
    <div className="space-y-4">
      {(seances.data?.length > 0 || filtres.actifs) && <FiltresSeances seances={seances.data} filtres={filtres} />}
      <AgendaSemaine requete={seances} seances={filtrerSeances(seances.data, filtres.valeurs)} lundi={lundi}
        onChangerLundi={setLundi} onOuvrir={onOuvrir} afficherClasse={false} />
    </div>
  );
}

function VueSemaine({ onOuvrir, filtres }) {
  const [semaine, setSemaine] = useState(null);
  const params = semaine ? { date_debut: enIso(semaine.start), date_fin: enIso(new Date(semaine.end.getTime() - 1)) } : null;
  const seances = useQuery({ queryKey: ['moi', 'planning-etudiant', params], queryFn: () => api.monPlanningEtudiant(params),
    enabled: Boolean(params) });
  const evenements = useMemo(() => evenementsDepuisSeances(filtrerSeances(seances.data, filtres.valeurs)), [seances.data, filtres.valeurs]);
  const changerSemaine = useCallback(({ start, end }) => setSemaine({ start, end }), []);
  return (
    <div className="space-y-4">
    {(seances.data?.length > 0 || filtres.actifs) && <FiltresSeances seances={seances.data} filtres={filtres} />}
    <PlanningGrid events={evenements} isLoading={false} isError={seances.isError} onRangeChange={changerSemaine} afficherClasse={false}
      onEventClick={(info) => onOuvrir(info.event.extendedProps)} />
    </div>
  );
}

export default function MonPlanningEtudiant() {
  const [vue, setVue] = useState('liste');
  const [details, setDetails] = useState(null);
  // Filtres partagés par les deux affichages : passer de la liste à la semaine les garde.
  const filtres = useFiltres(FILTRES_SEANCES);
  // La boîte de détails attend la forme des événements du calendrier (heure_debut / heure_fin effectives).
  const ouvrir = useCallback((s) => setDetails(s.creneau_effectif && !s.heure_debut ? evenementsDepuisSeances([s])[0].extendedProps : s), []);

  return (
    <div className="space-y-4">
      <PageHeader titre="Emploi du temps" description="Les séances publiées de votre classe.">
        <div role="radiogroup" aria-label="Affichage" className="inline-flex rounded-xl border border-border bg-card p-1">
          {[['liste', 'Liste'], ['semaine', 'Semaine']].map(([v, libelle]) => (
            <button
              key={v} type="button" role="radio" aria-checked={vue === v} onClick={() => setVue(v)}
              className={cn('min-h-9 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                vue === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              {libelle}
            </button>
          ))}
        </div>
      </PageHeader>
      {vue === 'liste' ? <VueListe onOuvrir={ouvrir} filtres={filtres} /> : <VueSemaine onOuvrir={ouvrir} filtres={filtres} />}
      <SeanceDetailsDialog seance={details} peutGerer={false} onFermer={() => setDetails(null)} onModifier={() => {}} />
    </div>
  );
}
