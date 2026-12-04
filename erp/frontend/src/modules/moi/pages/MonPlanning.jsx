import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import PageHeader from '@/components/shared/PageHeader';
import PlanningGrid from '@/modules/edt/components/PlanningGrid';
import FiltresSeances from '@/modules/edt/components/FiltresSeances';
import SeanceDetailsDialog from '@/modules/edt/components/SeanceDetailsDialog';
import { FILTRES_SEANCES, filtrerSeances } from '@/modules/edt/lib/filtresSeances';
import { useFiltres } from '@/hooks/useFiltres';
import { enIso, evenementsDepuisSeances } from '@/modules/edt/lib/planning';
import * as api from '../api';
import { regrouperMutualisees } from '../accueil/calculs';

export default function MonPlanning() {
  const [semaine, setSemaine] = useState(null);
  const [details, setDetails] = useState(null);
  const params = semaine ? { date_debut: enIso(semaine.start), date_fin: enIso(new Date(semaine.end.getTime() - 1)) } : null;
  const seances = useQuery({ queryKey: ['moi', 'planning', params], queryFn: () => api.monPlanning(params), enabled: Boolean(params) });
  const filtres = useFiltres(FILTRES_SEANCES);
  // Une séance mutualisée apparaît deux fois (une par classe) : une seule carte, avec ses deux classes.
  const evenements = useMemo(() => evenementsDepuisSeances(regrouperMutualisees(filtrerSeances(seances.data, filtres.valeurs))), [seances.data, filtres.valeurs]);
  const changerSemaine = useCallback(({ start, end }) => setSemaine({ start, end }), []);

  return (
    <div className="space-y-4">
      <PageHeader titre="Mon emploi du temps" description="Vos séances publiées, semaine par semaine." />
      {(seances.data?.length > 0 || filtres.actifs) && <FiltresSeances seances={seances.data} filtres={filtres} par="classe" />}
      <PlanningGrid events={evenements} isLoading={false} isError={seances.isError} onRangeChange={changerSemaine}
        onEventClick={(info) => setDetails(info.event.extendedProps)} />
      <SeanceDetailsDialog seance={details} peutGerer={false} onFermer={() => setDetails(null)} onModifier={() => {}} />
    </div>
  );
}
