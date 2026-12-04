import { useQuery } from '@tanstack/react-query';
import PageHeader from '@/components/shared/PageHeader';
import BarreFiltres from '@/components/shared/BarreFiltres';
import ChampRecherche from '@/components/shared/ChampRecherche';
import Selecteur from '@/components/shared/Selecteur';
import { useFiltres } from '@/hooks/useFiltres';
import { contient, egal } from '@/lib/filtrer';
import BarreAvancement, { LegendeAvancement } from '@/modules/edt/components/BarreAvancement';
import * as api from '../api';
import SelecteurClasse from '@/components/shared/SelecteurClasse';
import { classesDepuisLibelles } from '@/lib/classe';

const pct = (v, max) => (max ? Math.min(100, Math.round((v / max) * 100)) : 0);

const AVANCEMENTS = [{ valeur: 'en_cours', libelle: 'En cours' }, { valeur: 'termine', libelle: 'Terminés' }];
const FILTRES = { q: '', classe: '', avancement: '' };

export default function MesEnseignements() {
  const affectations = useQuery({ queryKey: ['moi', 'enseignements'], queryFn: api.mesEnseignements });
  const filtres = useFiltres(FILTRES);
  const { q, classe, avancement } = filtres.valeurs;
  const toutes = affectations.data ?? [];
  const visibles = toutes.filter((a) => egal(classe, a.classe_libelle) && contient(q, a.ec_code, a.ec_libelle)
    && (!avancement || (avancement === 'termine') === (a.heures_effectuees >= a.heures_prevues)));
  return (
    <div className="space-y-4">
      <PageHeader titre="Cours et avancement" description="Vos affectations et leur avancement."><LegendeAvancement /></PageHeader>
      {affectations.data?.length === 0 && <p className="text-sm text-muted-foreground">Aucune affectation pour l’instant.</p>}
      {toutes.length > 0 && (
        <BarreFiltres actifs={filtres.actifs} nombre={visibles.length} total={toutes.length} onEffacer={filtres.effacer} mot="cours">
          <ChampRecherche id="recherche-cours" className="sm:col-span-2" placeholder="Code ou intitulé de l’EC" valeur={q} onChange={filtres.changer('q')} />
          <SelecteurClasse id="filtre-classe" optionToutes="Toutes les classes" valeur={classe} onChange={filtres.changer('classe')}
            classes={classesDepuisLibelles(toutes.map((a) => a.classe_libelle))} />
          <Selecteur id="filtre-avancement" label="Avancement" vide="Tous" valeur={avancement} onChange={filtres.changer('avancement')} options={AVANCEMENTS} />
        </BarreFiltres>
      )}
      {filtres.actifs && visibles.length === 0 && <p className="text-sm text-muted-foreground">Aucun cours ne correspond aux filtres.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {visibles.map((a) => (
          <article key={a.id} className="space-y-2 carte p-4">
            <h2 className="titre-carte">{a.ec_code} — {a.ec_libelle}</h2>
            <p className="text-xs text-muted-foreground">{a.classe_libelle}, {a.type_seance ?? 'tous types'}</p>
            <BarreAvancement faites={pct(a.heures_effectuees, a.heures_prevues)} planifiees={pct(a.heures_consommees, a.heures_prevues)}
              label={`Avancement de ${a.ec_code}`} valeur={`${a.heures_effectuees} h faites sur ${a.heures_prevues} h`} />
            <p className="text-xs text-muted-foreground">{a.heures_effectuees} h faites et {a.heures_consommees} h planifiées sur {a.heures_prevues} h prévues</p>
          </article>
        ))}
      </div>
    </div>
  );
}
