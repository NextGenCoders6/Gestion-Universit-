/** Répartition des cours : une ligne par EC × classe, regroupées par classe et semestre ; avancement et enseignants affectés. */
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Pencil, Plus, Trash2 } from '@/components/ui/icons';
import EtatRequete from '@/components/shared/EtatRequete';
import Champ from '@/components/shared/Champ';
import ErreurFormulaire from '@/components/shared/ErreurFormulaire';
import FormModal from '@/components/shared/FormModal';
import PageHeader from '@/components/shared/PageHeader';
import BarreFiltres from '@/components/shared/BarreFiltres';
import ChampRecherche from '@/components/shared/ChampRecherche';
import Selecteur from '@/components/shared/Selecteur';
import { useFiltres } from '@/hooks/useFiltres';
import { contient, egal, optionsDistinctes } from '@/lib/filtrer';
import { useToast } from '@/hooks/use-toast';
import { confirmer } from '@/lib/confirmer';
import { erreursServeur } from '@/lib/erreurs';
import { cn } from '@/lib/utils';
import * as api from '../api';
import BarreAvancement, { LegendeAvancement } from '../components/BarreAvancement';
import { useAnnee, useEnseignants, useEnseignements, usePeutGerer } from '../hooks';
import SelecteurClasse from '@/components/shared/SelecteurClasse';
import { classesDepuisLibelles } from '@/lib/classe';

const pct = (v, max) => (max ? Math.min(100, Math.round((v / max) * 100)) : 0);
const CHAMPS = ['enseignant', 'type_seance', 'heures_prevues', 'hors_departement'];

function AffectationDialog({ ligne, affectation, onFermer }) {
  const client = useQueryClient();
  const { toast } = useToast();
  const enseignants = useEnseignants();
  const [erreurs, setErreurs] = useState({ champs: {}, global: null });
  const form = useForm({
    defaultValues: {
      enseignant: affectation ? String(affectation.enseignant) : '',
      type_seance: affectation?.type_seance ?? '',
      // Nouvelle affectation : propose les heures encore libres sur l'EC.
      heures_prevues: affectation ? String(affectation.heures_prevues)
        : String(Math.max(0, ligne.heures_max - ligne.affectations.reduce((s, a) => s + a.heures_prevues, 0))),
      hors_departement: affectation?.hors_departement ?? false,
    },
  });
  const enregistrer = useMutation({
    mutationFn: (v) => {
      const d = { enseignant: Number(v.enseignant), type_seance: v.type_seance || null,
        heures_prevues: Number(v.heures_prevues), hors_departement: Boolean(v.hors_departement) };
      return affectation ? api.modifierAffectation(affectation.id, d)
        : api.creerAffectation({ ...d, ec: ligne.ec, classe: ligne.classe });
    },
    onSuccess: (r) => {
      client.invalidateQueries({ queryKey: ['edt'] });
      toast({ title: 'Affectation enregistrée', description: r.warnings?.[0] });
      onFermer();
    },
    onError: (e) => setErreurs(erreursServeur(e, CHAMPS)),
  });
  const erreur = (n) => erreurs.champs[n] ?? form.formState.errors[n]?.message;

  // Heures encore libres sur l'EC, sans compter l'affectation en cours de modification.
  const autres = ligne.affectations.filter((a) => a.id !== affectation?.id).reduce((s, a) => s + a.heures_prevues, 0);
  const libres = Math.max(0, ligne.heures_max - autres);
  const liste = [...(enseignants.data ?? [])].sort((a, b) => a.nom_complet.localeCompare(b.nom_complet, 'fr'));
  // « Autre département » se coche seul selon le département de l'enseignant choisi ; on peut le corriger ensuite.
  const choix = useWatch({ control: form.control, name: 'enseignant' });
  useEffect(() => {
    if (!choix || choix === String(affectation?.enseignant ?? '')) return;
    const e = liste.find((x) => String(x.id) === choix);
    if (e?.departement_libelle && ligne.departement_libelle) {
      form.setValue('hors_departement', e.departement_libelle !== ligne.departement_libelle);
    }
  }, [choix]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FormModal open onClose={onFermer} title={affectation ? 'Modifier l’affectation' : 'Affecter un enseignant'}
      description={`${ligne.ec_libelle} (${ligne.ec_code}), ${classeCourte(ligne.classe_libelle)}, ${ligne.semestre} : ${ligne.heures_max} h au total.`}
      onConfirm={form.handleSubmit((v) => enregistrer.mutate(v))} isPending={enregistrer.isPending}>
      <div className="space-y-5">
        <Champ nom="enseignant" label="Enseignant" type="select" requis vide="Choisir un enseignant" register={form.register}
          erreur={erreur('enseignant')}
          options={liste.map((e) => ({ valeur: String(e.id), libelle: e.departement_libelle ? `${e.nom_complet}, ${e.departement_libelle}` : e.nom_complet }))} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Champ nom="type_seance" label="Type de séance" type="select" vide="Tous types" register={form.register}
            erreur={erreur('type_seance')} options={Object.entries(LIBELLES_TYPE).map(([v, l]) => ({ valeur: v, libelle: l }))} />
          <Champ nom="heures_prevues" label="Heures prévues" type="number" requis register={form.register}
            erreur={erreur('heures_prevues')}
            aide={libres > 0 ? `${libres} h encore libres sur ${ligne.heures_max} h.` : `Les ${ligne.heures_max} h sont déjà toutes affectées.`} />
        </div>
        <Champ nom="hors_departement" label="Enseignant d’un autre département" type="checkbox" register={form.register}
          aide={`Coché d’office si son département n’est pas ${ligne.departement_libelle}.`} />
        <ErreurFormulaire message={erreurs.global} />
      </div>
    </FormModal>
  );
}

const LIBELLES_TYPE = { CM: 'Cours magistral (CM)', TD: 'Travaux dirigés (TD)', TP: 'Travaux pratiques (TP)' };

// État de la répartition d'un EC entre enseignants : onglets de la page.
const ONGLETS = [
  ['', 'Tous'],
  ['sans', 'Sans enseignant'],
  ['incomplete', 'Heures à affecter'],
  ['depassee', 'Au-delà du volume'],
];
const FILTRES = { q: '', classe: '', semestre: '' };
// « L1 ECO — 2026-2027 » : l'année est celle de la page.
const classeCourte = (libelle) => String(libelle ?? '').replace(/\s+—\s+\d{4}-\d{4}$/, '');
const totalAffecte = (l) => l.affectations.reduce((s, a) => s + a.heures_prevues, 0);

/** États de répartition d'un EC (un EC sans enseignant a aussi des heures à affecter). */
function repartition(l) {
  const affecte = totalAffecte(l);
  if (l.affectations.length === 0) return ['sans', 'incomplete'];
  if (affecte > l.heures_max) return ['depassee'];
  return affecte < l.heures_max ? ['incomplete'] : ['complete'];
}

/** Regroupe les lignes par classe puis par semestre, dans l'ordre d'arrivée. */
function regrouper(lignes) {
  const groupes = new Map();
  for (const l of lignes) {
    const cle = `${l.classe_libelle}|${l.semestre}`;
    if (!groupes.has(cle)) groupes.set(cle, { classe: l.classe_libelle, semestre: l.semestre, lignes: [] });
    groupes.get(cle).lignes.push(l);
  }
  return [...groupes.values()];
}

function Ligne({ l, peutGerer, onAffecter, onModifier, onSupprimer }) {
  const affecte = totalAffecte(l);
  const etat = repartition(l)[0];
  return (
    <li className="grid gap-x-6 gap-y-3 px-5 py-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.6fr)] lg:items-start">
      <div className="min-w-0">
        <p className="font-medium text-foreground">{l.ec_libelle}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{l.ec_code}, {l.departement_libelle}</p>
      </div>
      <div className="space-y-1.5">
        <BarreAvancement faites={pct(l.heures_effectuees, l.heures_max)} planifiees={pct(l.heures_consommees, l.heures_max)}
          label={`Avancement de ${l.ec_code}`} valeur={`${l.heures_effectuees} h faites, ${l.heures_consommees} h planifiées sur ${l.heures_max} h`} />
        <p className="chiffres text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{l.heures_effectuees} h</span> faites sur {l.heures_max} h, {l.heures_consommees} h planifiées
        </p>
      </div>
      <div className="min-w-0 space-y-1.5">
        {l.affectations.map((a) => (
          <div key={a.id} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium text-foreground">{a.enseignant_nom}</span>
              <span className="text-muted-foreground">
                {' '}{a.type_seance ?? 'tous types'}, {a.heures_consommees}/{a.heures_prevues} h{a.hors_departement ? ', hors département' : ''}
              </span>
            </span>
            {peutGerer && (
              <span className="flex shrink-0">
                <Button size="icon" variant="ghost" className="size-7" aria-label={`Modifier l’affectation de ${a.enseignant_nom}`}
                  onClick={() => onModifier(a)}><Pencil className="size-3.5" /></Button>
                <Button size="icon" variant="ghost" className="size-7" aria-label={`Supprimer l’affectation de ${a.enseignant_nom}`}
                  onClick={() => onSupprimer(a)}><Trash2 className="size-3.5" /></Button>
              </span>
            )}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className={cn('chiffres', etat === 'complete' ? 'text-muted-foreground' : 'font-medium text-warning')}>
            {etat === 'sans' ? 'Aucun enseignant affecté'
              : etat === 'depassee' ? `${affecte} h affectées, au-delà des ${l.heures_max} h`
                : `${affecte} h affectées sur ${l.heures_max} h`}
          </span>
          {peutGerer && (
            <button type="button" onClick={onAffecter}
              className="inline-flex min-h-6 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Plus className="size-3.5" aria-hidden="true" /> Affecter un enseignant
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export default function Enseignements() {
  const peutGerer = usePeutGerer();
  const client = useQueryClient();
  const { toast } = useToast();
  const annee = useAnnee();
  const lignes = useEnseignements(annee.data ? { annee: annee.data.id } : {});
  const [edition, setEdition] = useState(null);
  const [onglet, setOnglet] = useState('');
  const filtres = useFiltres(FILTRES);
  const { q, classe, semestre } = filtres.valeurs;
  const toutes = lignes.data?.results ?? [];
  const filtrees = toutes.filter((l) => egal(classe, l.classe_libelle) && egal(semestre, l.semestre)
    && contient(q, l.ec_code, l.ec_libelle, l.departement_libelle, l.affectations.map((a) => a.enseignant_nom)));
  const compte = (v) => (v ? filtrees.filter((l) => repartition(l).includes(v)).length : filtrees.length);
  const visibles = onglet ? filtrees.filter((l) => repartition(l).includes(onglet)) : filtrees;

  const supprimer = useMutation({
    mutationFn: (id) => api.supprimerAffectation(id),
    onSuccess: () => { client.invalidateQueries({ queryKey: ['edt'] }); toast({ title: 'Affectation supprimée' }); },
    onError: (e) => toast({ title: 'Suppression impossible', description: erreursServeur(e).global, variant: 'destructive' }),
  });
  const demanderSuppression = async (a) => {
    if (await confirmer({ titre: `Supprimer l’affectation de ${a.enseignant_nom} ?`, libelleConfirmer: 'Supprimer', destructif: true })) {
      supprimer.mutate(a.id);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader titre="Répartition des cours" description="Volume de chaque EC dans chaque classe et répartition entre enseignants.">
        <LegendeAvancement />
      </PageHeader>
      <EtatRequete requete={lignes}>
        {() => (toutes.length === 0 ? <p className="text-sm text-muted-foreground">Aucun enseignement dans votre périmètre.</p> : (
          <>
            <BarreFiltres actifs={filtres.actifs} nombre={filtrees.length} total={toutes.length} onEffacer={filtres.effacer} mot="enseignement">
              <ChampRecherche id="recherche-enseignement" placeholder="EC, département ou enseignant" valeur={q} onChange={filtres.changer('q')} />
              <SelecteurClasse id="filtre-classe" optionToutes="Toutes les classes" valeur={classe} onChange={filtres.changer('classe')}
                classes={classesDepuisLibelles(toutes.map((l) => l.classe_libelle))} />
              <Selecteur id="filtre-semestre" label="Semestre" vide="Tous" valeur={semestre} onChange={filtres.changer('semestre')}
                options={optionsDistinctes(toutes, (l) => l.semestre)} />
            </BarreFiltres>

            <div role="radiogroup" aria-label="Répartition" className="flex flex-wrap gap-1 border-b border-border">
              {ONGLETS.filter(([v]) => !v || compte(v) > 0 || onglet === v).map(([v, libelle]) => (
                <button key={v || 'tous'} type="button" role="radio" aria-checked={onglet === v} onClick={() => setOnglet(v)}
                  className={cn('-mb-px inline-flex min-h-10 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    onglet === v ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                  {libelle}
                  <span className={cn('chiffres rounded-md px-1.5 text-xs', onglet === v ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>{compte(v)}</span>
                </button>
              ))}
            </div>

            {visibles.length === 0 && <p className="text-sm text-muted-foreground">Aucun enseignement ne correspond.</p>}
            {regrouper(visibles).map((g) => (
              <section key={`${g.classe}|${g.semestre}`} aria-label={`${classeCourte(g.classe)}, ${g.semestre}`} className="space-y-2">
                <h2 className="flex items-baseline gap-2 text-base font-semibold text-foreground">
                  {classeCourte(g.classe)}
                  <span className="text-sm font-normal text-muted-foreground">{g.semestre}, {g.lignes.length} EC</span>
                </h2>
                <ul className="carte divide-y divide-border overflow-hidden">
                  {g.lignes.map((l) => (
                    <Ligne key={`${l.ec}-${l.classe}`} l={l} peutGerer={peutGerer}
                      onAffecter={() => setEdition({ ligne: l, affectation: null })}
                      onModifier={(a) => setEdition({ ligne: l, affectation: a })}
                      onSupprimer={demanderSuppression} />
                  ))}
                </ul>
              </section>
            ))}
          </>
        ))}
      </EtatRequete>
      {edition && <AffectationDialog {...edition} onFermer={() => setEdition(null)} />}
    </div>
  );
}
