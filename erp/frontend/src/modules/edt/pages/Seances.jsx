/** Liste des séances : filtres repliables, publication en masse des brouillons, conflits. */
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Plus, Send } from '@/components/ui/icons';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import BarreFiltres from '@/components/shared/BarreFiltres';
import DataTable from '@/components/shared/DataTable';
import Pastille from '@/components/shared/Pastille';
import ErreurFormulaire from '@/components/shared/ErreurFormulaire';
import PageHeader from '@/components/shared/PageHeader';
import Selecteur from '@/components/shared/Selecteur';
import { useFiltres } from '@/hooks/useFiltres';
import { useToast } from '@/hooks/use-toast';
import { optionsDistinctes } from '@/lib/filtrer';
import { erreursServeur } from '@/lib/erreurs';
import { cn, formatDate } from '@/lib/utils';
import { jjmmaaaa } from '../lib/planning';
import * as api from '../api';
import SeanceDetailsDialog from '../components/SeanceDetailsDialog';
import SeanceFormDialog from '../components/SeanceFormDialog';
import { classesEtEcs, useAnnee, useEnseignants, useEnseignements, usePeutGerer, useSeances } from '../hooks';
import { STATUT_LABELS, TON_STATUT_SEANCE } from '../lib/constantes';
import SelecteurClasse from '@/components/shared/SelecteurClasse';

const AIDE_PUBLICATION = 'Cochez des séances en brouillon pour les publier.';
// Classe, enseignant et période sont filtrés par le serveur ; matière, type et statut, sur les séances chargées
// (le statut l'est côté client pour compter chaque onglet).
const FILTRES = { classe: '', enseignant: '', ec: '', type: '', du: '', au: '' };
const ONGLETS = [['', 'Toutes'], ['brouillon', 'Brouillons'], ['Confirmée', 'Confirmées'], ['Reportée', 'Reportées'], ['Annulée', 'Annulées']];
// « L2 INFO — 2026-2027 » : l'année est déjà dans la description de la page.
const classeCourte = (libelle) => String(libelle ?? '').replace(/\s+—\s+\d{4}-\d{4}$/, '');
const LIBELLES_TYPE = { CM: 'Cours magistral (CM)', TD: 'Travaux dirigés (TD)', TP: 'Travaux pratiques (TP)' };

export default function Seances() {
  const peutGerer = usePeutGerer();
  const client = useQueryClient();
  const { toast } = useToast();
  const annee = useAnnee();
  const filtres = useFiltres(FILTRES);
  const { valeurs } = filtres;
  const params = useMemo(() => ({
    ...(annee.data ? { annee: annee.data.id } : {}),
    ...(valeurs.classe ? { classe: valeurs.classe } : {}),
    ...(valeurs.enseignant ? { enseignant: valeurs.enseignant } : {}),
    ...(valeurs.du ? { date_debut: valeurs.du } : {}),
    ...(valeurs.au ? { date_fin: valeurs.au } : {}),
  }), [annee.data, valeurs]);
  const seances = useSeances(params);
  const classes = classesEtEcs(useEnseignements(annee.data ? { annee: annee.data.id } : {}).data?.results);
  const enseignants = useEnseignants();
  const [statut, setStatut] = useState('');
  const filtrees = useMemo(() => (seances.data ?? []).filter((s) => (!valeurs.ec || s.ec_code === valeurs.ec)
    && (!valeurs.type || s.type_seance === valeurs.type)), [seances.data, valeurs]);
  const compte = (st) => (st ? filtrees.filter((s) => s.statut === st).length : filtrees.length);
  const lignes = useMemo(() => (statut ? filtrees.filter((s) => s.statut === statut) : filtrees), [filtrees, statut]);
  const brouillonsVisibles = lignes.filter((s) => s.statut === 'brouillon');
  const libelleEc = (code) => {
    const s = (seances.data ?? []).find((x) => x.ec_code === code);
    return s?.ec_libelle ? `${s.ec_libelle} (${code})` : code;
  };
  const [selection, setSelection] = useState(new Set());
  // Changer un filtre vide la sélection : on ne publie jamais une séance qu'on ne voit plus.
  const changer = (cle) => (v) => { setSelection(new Set()); filtres.changer(cle)(v); };
  const effacer = () => { setSelection(new Set()); filtres.effacer(); };
  const [erreursPublication, setErreursPublication] = useState(null);
  const [formulaire, setFormulaire] = useState(null);
  const [details, setDetails] = useState(null);
  const [voirConflits, setVoirConflits] = useState(false);
  const conflits = useQuery({
    queryKey: ['edt', 'conflits', annee.data?.id],
    queryFn: () => api.listerConflits({ annee: annee.data.id }),
    enabled: voirConflits && Boolean(annee.data),
  });

  const publier = useMutation({
    mutationFn: () => api.publierEnMasse([...selection]),
    onSuccess: (r) => {
      setErreursPublication(null);
      setSelection(new Set());
      client.invalidateQueries({ queryKey: ['edt'] });
      toast({ title: r.detail });
    },
    onError: (e) => {
      const data = e?.response?.data;
      setErreursPublication(data?.erreurs?.length ? data : { detail: erreursServeur(e).global, erreurs: [] });
    },
  });

  const tousCoches = brouillonsVisibles.length > 0 && brouillonsVisibles.every((s) => selection.has(s.id));
  const basculerTous = () => setSelection(tousCoches ? new Set() : new Set(brouillonsVisibles.map((s) => s.id)));
  const choisirStatut = (v) => { setSelection(new Set()); setStatut(v); };

  const basculer = (id) => setSelection((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  const colonnes = [
    // Case à cocher seulement s'il y a des brouillons à publier : sinon la colonne resterait vide.
    ...(peutGerer && brouillonsVisibles.length > 0 ? [{
      key: 'choix',
      label: (
        <input type="checkbox" className="size-4 accent-primary" checked={tousCoches}
          ref={(el) => { if (el) el.indeterminate = !tousCoches && brouillonsVisibles.some((s) => selection.has(s.id)); }}
          onChange={basculerTous} aria-label={brouillonsVisibles.length === 1 ? 'Sélectionner le brouillon affiché' : `Sélectionner les ${brouillonsVisibles.length} brouillons affichés`} />
      ),
      render: (s) => (s.statut === 'brouillon' ? (
        <input type="checkbox" className="size-4 accent-primary" checked={selection.has(s.id)} onChange={() => basculer(s.id)}
          aria-label={`Sélectionner la séance du ${jjmmaaaa(s.date_seance)}`} />
      ) : null),
    }] : []),
    {
      key: 'date', label: 'Date',
      render: (s) => (
        <span className="whitespace-nowrap">
          <span className="block font-medium text-foreground">{formatDate(s.creneau_effectif.jour)}</span>
          <span className="chiffres block text-xs text-muted-foreground">{s.creneau_effectif.debut}–{s.creneau_effectif.fin}</span>
        </span>
      ),
    },
    {
      key: 'ec', label: 'Matière',
      render: (s) => (
        <span className="block min-w-0">
          <span className="block font-medium text-foreground">{s.ec_libelle}</span>
          <span className="block text-xs text-muted-foreground">{s.ec_code}</span>
        </span>
      ),
    },
    { key: 'classe_libelle', label: 'Classe', render: (s) => <span className="whitespace-nowrap">{classeCourte(s.classe_libelle)}</span> },
    { key: 'enseignant_nom', label: 'Enseignant' },
    { key: 'type_seance', label: 'Type', render: (s) => <span title={LIBELLES_TYPE[s.type_seance]}>{s.type_seance}</span> },
    {
      key: 'statut', label: 'Statut',
      render: (s) => <Pastille ton={TON_STATUT_SEANCE[s.statut]}>{STATUT_LABELS[s.statut] ?? s.statut}</Pastille>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader titre="Suivi des séances"
        description={`Toutes les séances${annee.data ? ` de l’année ${annee.data.libelle}` : ''} : publier les brouillons, repérer les conflits.`}>
        <Button variant="outline" onClick={() => setVoirConflits((v) => !v)}>
          {voirConflits ? 'Masquer les conflits' : 'Voir les conflits'}
        </Button>
        {peutGerer && (
          <>
            {/* Désactivé tant que rien n'est coché : la raison est dite au survol et aux lecteurs d'écran. */}
            <span title={selection.size === 0 ? AIDE_PUBLICATION : undefined}>
              <Button variant="outline" disabled={selection.size === 0 || publier.isPending} onClick={() => publier.mutate()}
                aria-describedby={selection.size === 0 ? 'aide-publication' : undefined}>
                <Send className="size-4" /> Publier la sélection{selection.size ? ` (${selection.size})` : ''}
              </Button>
              <span id="aide-publication" className="sr-only">{AIDE_PUBLICATION}</span>
            </span>
            <Button onClick={() => setFormulaire({})}><Plus className="size-4" /> Nouvelle séance</Button>
          </>
        )}
      </PageHeader>

      <BarreFiltres actifs={filtres.actifs} nombre={lignes.length} total={(seances.data ?? []).length} onEffacer={effacer} mot="séance">
        <SelecteurClasse id="f-classe" optionToutes="Toutes les classes" valeur={valeurs.classe} onChange={changer('classe')}
          classes={classes} />
        <Selecteur id="f-enseignant" label="Enseignant" vide="Tous" valeur={valeurs.enseignant} onChange={changer('enseignant')}
          options={(enseignants.data ?? []).map((e) => ({ valeur: String(e.id), libelle: e.nom_complet }))} />
        <Selecteur id="f-ec" label="Matière" vide="Toutes" valeur={valeurs.ec} onChange={changer('ec')}
          options={optionsDistinctes(seances.data, (s) => s.ec_code, libelleEc)} />
        <Selecteur id="f-type" label="Type" vide="Tous" valeur={valeurs.type} onChange={changer('type')}
          options={optionsDistinctes(seances.data, (s) => s.type_seance, (t) => LIBELLES_TYPE[t] ?? t)} />
        <div className="space-y-1.5">
          <Label htmlFor="f-du">Du</Label>
          <Input id="f-du" type="date" value={valeurs.du} max={valeurs.au || undefined} onChange={(e) => changer('du')(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-au">Au</Label>
          <Input id="f-au" type="date" value={valeurs.au} min={valeurs.du || undefined} onChange={(e) => changer('au')(e.target.value)} />
        </div>
      </BarreFiltres>

      <div role="radiogroup" aria-label="Statut" className="flex flex-wrap gap-1 border-b border-border">
        {ONGLETS.filter(([v]) => !v || compte(v) > 0 || statut === v).map(([v, libelle]) => (
          <button
            key={v || 'toutes'} type="button" role="radio" aria-checked={statut === v} onClick={() => choisirStatut(v)}
            className={cn('-mb-px inline-flex min-h-10 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              statut === v ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}
          >
            {libelle}
            <span className={cn('chiffres rounded-md px-1.5 text-xs', statut === v ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>{compte(v)}</span>
          </button>
        ))}
      </div>

      {erreursPublication && (
        <div role="alert" className="space-y-1 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <p className="font-medium">{erreursPublication.detail}</p>
          {erreursPublication.erreurs.map((m) => <p key={m}>{m}</p>)}
        </div>
      )}

      {voirConflits && (
        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-sm font-semibold">Séances publiées en conflit</p>
          {conflits.isLoading ? <p className="text-sm text-muted-foreground">Recherche…</p>
            : conflits.data?.count ? (
              <ul className="space-y-1 text-sm">
                {conflits.data.results.map((s) => (
                  <li key={s.id} className="grid gap-x-4 sm:grid-cols-[11rem_6rem_1fr_1fr]"><span>{formatDate(s.creneau_effectif.jour)} {s.creneau_effectif.debut}–{s.creneau_effectif.fin}</span><span>{s.ec_code}</span><span>{s.classe_libelle}</span><span className="text-muted-foreground">{s.enseignant_nom}</span></li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Aucun conflit.</p>}
          <ErreurFormulaire message={conflits.isError ? erreursServeur(conflits.error).global : null} />
        </div>
      )}

      <DataTable
        columns={colonnes}
        data={lignes}
        isLoading={seances.isLoading}
        isError={seances.isError}
        actionsSupplementaires={[{ libelle: 'Ouvrir', onClick: (s) => setDetails(s) }]}
        libelleLigne={(s) => `${s.ec_libelle} du ${formatDate(s.creneau_effectif.jour)}`}
        emptyMessage={filtres.actifs ? 'Aucune séance ne correspond aux filtres.'
          : statut ? `Aucune séance « ${STATUT_LABELS[statut] ?? statut} ».` : 'Aucune séance.'}
      />

      {formulaire && (
        <SeanceFormDialog seance={formulaire.id ? formulaire : null} onFermer={() => setFormulaire(null)} />
      )}
      <SeanceDetailsDialog seance={details} peutGerer={peutGerer} onFermer={() => setDetails(null)}
        onModifier={(s) => { setDetails(null); setFormulaire(s); }} />
    </div>
  );
}
