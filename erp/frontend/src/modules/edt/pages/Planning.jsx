/** Planning hebdomadaire : grille ou liste, filtres repliables, création au clic, déplacement par glisser-déposer. */
import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Plus } from '@/components/ui/icons';
import BarreFiltres from '@/components/shared/BarreFiltres';
import PageHeader from '@/components/shared/PageHeader';
import Selecteur from '@/components/shared/Selecteur';
import { useFiltres } from '@/hooks/useFiltres';
import { useToast } from '@/hooks/use-toast';
import { optionsDistinctes } from '@/lib/filtrer';
import { cn } from '@/lib/utils';
import * as api from '../api';
import AgendaSemaine from '../components/AgendaSemaine';
import PlanningGrid from '../components/PlanningGrid';
import SeanceDetailsDialog from '../components/SeanceDetailsDialog';
import SeanceFormDialog from '../components/SeanceFormDialog';
import { classesEtEcs, useAnnee, useEnseignants, useEnseignements, usePeutGerer, useSeances } from '../hooks';
import { deplacerSeance, enHeure, enIso, evenementsDepuisSeances } from '../lib/planning';
import { lundiDe, plusJours } from '../lib/semaine';
import { regrouperMutualisees } from '@/modules/moi/accueil/calculs';
import SelecteurClasse from '@/components/shared/SelecteurClasse';

// Classe et enseignant sont filtrés par le serveur ; matière et type, sur les séances de la semaine chargée.
const FILTRES = { enseignant: '', ec: '', type: '' };
// Une classe à la fois par défaut (la dernière consultée, sinon la première du périmètre) : une classe
// n'a jamais deux séances au même créneau, la grille se lit donc sans cartes côte à côte.
const CLE_CLASSE = 'edt.planning.classe';
const lireClasse = () => { try { return localStorage.getItem(CLE_CLASSE) ?? ''; } catch { return ''; } };
const retenirClasse = (v) => { try { localStorage.setItem(CLE_CLASSE, v); } catch { /* stockage indisponible */ } };
const LIBELLES_TYPE = { CM: 'Cours magistral (CM)', TD: 'Travaux dirigés (TD)', TP: 'Travaux pratiques (TP)' };

const filtreServeur = ({ classe, enseignant }) => ({ ...(classe ? { classe } : {}), ...(enseignant ? { enseignant } : {}) });
const filtrerLocal = (seances, { ec, type }) => (seances ?? []).filter((s) => (!ec || s.ec_code === ec) && (!type || s.type_seance === type));

export default function Planning() {
  const peutGerer = usePeutGerer();
  const client = useQueryClient();
  const { toast } = useToast();
  const annee = useAnnee();
  const enseignants = useEnseignants();
  const enseignements = useEnseignements(annee.data ? { annee: annee.data.id } : {});
  const classes = classesEtEcs(enseignements.data?.results);
  // Les séances attendent la liste des classes : sinon on chargerait d'abord toutes les classes pour rien.
  const pret = enseignements.isSuccess || enseignements.isError;
  const filtres = useFiltres(FILTRES);
  // `choix` reste nul tant que la personne n'a rien choisi : la classe par défaut s'applique alors.
  const [choix, setChoix] = useState(null);
  const memorisee = lireClasse();
  const classeParDefaut = memorisee === 'toutes' ? ''
    : classes.some((c) => String(c.id) === memorisee) ? memorisee : (classes[0] ? String(classes[0].id) : '');
  const classe = choix ?? classeParDefaut;
  const valeurs = useMemo(() => ({ ...filtres.valeurs, classe }), [filtres.valeurs, classe]);
  const choisirClasse = (v) => { setChoix(v); retenirClasse(v || 'toutes'); };
  const [vue, setVue] = useState('semaine');
  const [semaine, setSemaine] = useState(null);
  const [lundi, setLundi] = useState(() => lundiDe(new Date()));
  const [formulaire, setFormulaire] = useState(null);
  const [details, setDetails] = useState(null);

  const params = useMemo(() => (semaine ? {
    date_debut: enIso(semaine.start),
    date_fin: enIso(new Date(semaine.end.getTime() - 1)),
    ...filtreServeur(valeurs),
  } : null), [semaine, valeurs]);
  const seancesGrille = useSeances(params, { enabled: pret && vue === 'semaine' && Boolean(params) });
  // Vue liste : mêmes filtres, semaine pilotée par l'agenda (lundi → dimanche).
  const paramsListe = useMemo(() => ({
    date_debut: enIso(lundi), date_fin: enIso(plusJours(lundi, 6)), ...filtreServeur(valeurs),
  }), [lundi, valeurs]);
  const seancesListe = useSeances(paramsListe, { enabled: pret && vue === 'liste' });

  const chargees = (vue === 'liste' ? seancesListe : seancesGrille).data;
  const retenues = useMemo(() => filtrerLocal(chargees, valeurs), [chargees, valeurs]);
  const evenements = useMemo(
    // Paire mutualisée (même cours, même créneau, deux classes) : une seule carte avec ses deux classes.
    // Déplacer la carte déplace la paire (le serveur valide et déplace les jumelles ensemble).
    () => (vue === 'semaine' ? evenementsDepuisSeances(regrouperMutualisees(retenues), { modifiable: peutGerer }) : []),
    [vue, retenues, peutGerer],
  );
  // Options de matière et de type tirées de la semaine affichée ; un choix fait ailleurs reste proposé.
  const libelleEc = (code) => {
    const s = (chargees ?? []).find((x) => x.ec_code === code);
    return s?.ec_libelle ? `${s.ec_libelle} (${code})` : code;
  };
  const avecChoix = (liste, choix, libelle) => (choix && !liste.some((o) => o.valeur === choix) ? [...liste, { valeur: choix, libelle: libelle(choix) }] : liste);
  const optionsEc = avecChoix(optionsDistinctes(chargees, (s) => s.ec_code, libelleEc), valeurs.ec, libelleEc);
  const libelleType = (t) => LIBELLES_TYPE[t] ?? t;
  const optionsType = avecChoix(optionsDistinctes(chargees, (s) => s.type_seance, libelleType), valeurs.type, libelleType);

  // La boîte de détails attend la forme des événements du calendrier.
  const ouvrirDepuisListe = (s) => setDetails(evenementsDepuisSeances([s], { modifiable: peutGerer })[0].extendedProps);
  const changerSemaine = useCallback(({ start, end }) => setSemaine({ start, end }), []);

  const deposer = async (info) => {
    const ok = await deplacerSeance(info, { modifier: api.modifierSeance, notifier: toast });
    if (ok) {
      toast({ title: 'Séance déplacée' });
      client.invalidateQueries({ queryKey: ['edt'] });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        titre="Planning des classes"
        description={vue === 'liste'
          ? 'Les séances de la semaine, jour par jour ; cliquez sur une séance pour voir son détail.'
          : 'Glissez une séance pour la déplacer ; cliquez sur un créneau libre pour en créer une.'}
      >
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
        {peutGerer && <Button onClick={() => setFormulaire({})}><Plus className="size-4" /> Nouvelle séance</Button>}
      </PageHeader>

      <div className="flex flex-wrap items-end gap-3">
        <SelecteurClasse id="p-classe" optionToutes="Toutes les classes" valeur={classe} onChange={choisirClasse} className="w-full sm:w-64"
          classes={classes} />
      </div>

      <BarreFiltres actifs={filtres.actifs} nombre={retenues.length} total={(chargees ?? []).length} onEffacer={filtres.effacer} mot="séance">
        <Selecteur id="p-enseignant" label="Enseignant" vide="Tous" valeur={valeurs.enseignant} onChange={filtres.changer('enseignant')}
          options={(enseignants.data ?? []).map((e) => ({ valeur: String(e.id), libelle: e.nom_complet }))} />
        <Selecteur id="p-ec" label="Matière" vide="Toutes" valeur={valeurs.ec} onChange={filtres.changer('ec')} options={optionsEc} />
        <Selecteur id="p-type" label="Type" vide="Tous" valeur={valeurs.type} onChange={filtres.changer('type')} options={optionsType} />
      </BarreFiltres>

      {vue === 'liste' ? (
        <AgendaSemaine requete={seancesListe} seances={retenues} lundi={lundi} onChangerLundi={setLundi} onOuvrir={ouvrirDepuisListe}
          afficherEnseignant={!valeurs.enseignant}
          onAjouter={peutGerer ? (jour) => setFormulaire({ date_seance: jour, classe: valeurs.classe || undefined, enseignant: valeurs.enseignant || undefined }) : undefined} />
      ) : (
        <PlanningGrid
          events={evenements}
          isLoading={false}
          isError={seancesGrille.isError}
          onRangeChange={changerSemaine}
          onEventClick={(info) => setDetails(info.event.extendedProps)}
          onDateClick={(info) => peutGerer && setFormulaire({
            date_seance: enIso(info.date), heure_debut: enHeure(info.date),
            classe: valeurs.classe || undefined, enseignant: valeurs.enseignant || undefined,
          })}
          onEventDrop={peutGerer ? deposer : undefined}
          ajoutRapide={peutGerer}
        />
      )}

      {formulaire && (
        <SeanceFormDialog seance={formulaire.id ? formulaire : null} initial={formulaire.id ? null : formulaire}
          onFermer={() => setFormulaire(null)} />
      )}
      <SeanceDetailsDialog seance={details} peutGerer={peutGerer} onFermer={() => setDetails(null)}
        onModifier={(s) => { setDetails(null); setFormulaire(s); }} />
    </div>
  );
}
