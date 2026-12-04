/** Dépenses de transport : saisie (responsable), annulation, reçus. La Logistique les lit dans « Coûts ». */
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Plus } from '@/components/ui/icons';
import BoutonRecu from '@/components/shared/BoutonRecu';
import { LigneMobile, ListeMobile } from '@/components/shared/ListeMobile';
import { useEcranEtroit } from '@/hooks/useMediaQuery';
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
import { erreursServeur } from '@/lib/erreurs';
import * as api from '../api';
import { MotifDialog } from '../components/Dialogues';
import { useEstResponsableFinance } from '../hooks';
import { dateFr, fcfa } from '../lib/format';

const TYPES = [{ valeur: 'carburant', libelle: 'Carburant' }, { valeur: 'entretien', libelle: 'Entretien' }, { valeur: 'reparation', libelle: 'Réparation' }];

function DepenseDialog({ onFermer, onCree }) {
  const bus = useQuery({ queryKey: ['finance', 'bus'], queryFn: api.listerBusFinance });
  const form = useForm({ defaultValues: { bus: '', type: '', montant: '', date: '', description: '' } });
  const [erreurs, setErreurs] = useState({ champs: {}, global: null });
  const [enCours, setEnCours] = useState(false);
  const soumettre = async (v) => {
    setEnCours(true);
    try { onCree(await api.creerDepense({ ...v, bus: Number(v.bus), date: v.date || null })); onFermer(); }
    catch (e) { setErreurs(erreursServeur(e, ['bus', 'type', 'montant', 'date', 'description'])); } finally { setEnCours(false); }
  };
  const erreur = (n) => erreurs.champs[n] ?? form.formState.errors[n]?.message;
  return (
    <FormModal open onClose={onFermer} title="Nouvelle dépense de transport" onConfirm={form.handleSubmit(soumettre)} isPending={enCours}>
      <div className="space-y-3">
        <Champ nom="bus" label="Bus" type="select" requis register={form.register} erreur={erreur('bus')}
          options={(bus.data ?? []).map((b) => ({ valeur: String(b.id), libelle: `Bus ${b.numero} (${b.plaque})` }))} />
        <Champ nom="type" label="Type" type="select" requis register={form.register} erreur={erreur('type')} options={TYPES} />
        <Champ nom="montant" label="Montant (FCFA)" type="number" requis register={form.register} erreur={erreur('montant')} />
        <Champ nom="date" label="Date" type="date" register={form.register} erreur={erreur('date')} aide="Aujourd’hui si vide." />
        <Champ nom="description" label="Description" register={form.register} erreur={erreur('description')} />
        <ErreurFormulaire message={erreurs.global} />
      </div>
    </FormModal>
  );
}

const ETATS = [{ valeur: 'valides', libelle: 'Valides' }, { valeur: 'annulees', libelle: 'Annulées' }];
const FILTRES = { q: '', bus: '', type: '', etat: '' };

export default function Transports() {
  const client = useQueryClient();
  const { toast } = useToast();
  const responsable = useEstResponsableFinance();
  const etroit = useEcranEtroit();
  const [dialogue, setDialogue] = useState(null);
  const liste = useQuery({ queryKey: ['finance', 'transports'], queryFn: () => api.listerTransports({ page_size: 200 }) });
  const rafraichir = () => client.invalidateQueries({ queryKey: ['finance'] });
  const filtres = useFiltres(FILTRES);
  const { q, bus, type, etat } = filtres.valeurs;
  const toutes = liste.data?.results ?? [];
  const lignes = toutes.filter((d) => egal(bus, d.bus_numero) && egal(type, d.type)
    && (!etat || (etat === 'annulees') === Boolean(d.annule)) && contient(q, d.numero, d.description, d.type_libelle));
  // Total des dépenses retenues, hors annulées (elles ne pèsent plus au journal).
  const total = lignes.filter((d) => !d.annule).reduce((t, d) => t + Number(d.montant), 0);
  return (
    <div className="space-y-4">
      <PageHeader titre="Transports" description="Carburant, entretien et réparations des bus ; chaque dépense passe au journal.">
        {responsable && <Button onClick={() => setDialogue('nouvelle')}><Plus /> Nouvelle dépense</Button>}
      </PageHeader>
      <BarreFiltres actifs={filtres.actifs} nombre={lignes.length} total={toutes.length} onEffacer={filtres.effacer} mot="dépense">
        <ChampRecherche id="recherche-depense" placeholder="Numéro ou description" valeur={q} onChange={filtres.changer('q')} />
        <Selecteur id="filtre-bus" label="Bus" vide="Tous" valeur={bus} onChange={filtres.changer('bus')}
          options={optionsDistinctes(toutes, (d) => d.bus_numero, (n) => `Bus ${n}`)} />
        <Selecteur id="filtre-type" label="Type" vide="Tous" valeur={type} onChange={filtres.changer('type')} options={TYPES} />
        <Selecteur id="filtre-etat" label="État" vide="Toutes" valeur={etat} onChange={filtres.changer('etat')} options={ETATS} />
      </BarreFiltres>
      {etroit ? (
        <ListeMobile vide={filtres.actifs ? 'Aucune dépense ne correspond aux filtres.' : 'Aucune dépense.'}
          pied={<span className="flex justify-between gap-3"><span>Total{filtres.actifs ? ' filtré' : ''}</span><span className="chiffres">{fcfa(total)}</span></span>}>
          {lignes.map((d) => (
            <LigneMobile key={d.id} annule={d.annule} titre={`${d.type_libelle}${d.description ? ` — ${d.description}` : ''}`}
              sousTitre={`Bus ${d.bus_numero}, ${dateFr(d.date)}`} montant={fcfa(d.montant)}
              details={<><span className="font-mono">{d.numero}</span>{d.annule && <span className="text-destructive">Annulée</span>}</>}
              actions={<>
                {responsable && !d.annule && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDialogue({ annuler: d })}>Annuler</Button>}
                <BoutonRecu numero={d.numero} charger={() => api.pdf(`/finance/transports/${d.id}/recu.pdf`)} />
              </>} />
          ))}
        </ListeMobile>
      ) : (
      <div className="carte overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-muted/50 text-xs font-semibold text-muted-foreground"><tr>
            <th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Bus</th><th className="px-3 py-2 text-left">Dépense</th><th className="px-3 py-2 text-right">Montant</th><th className="relative px-2 py-2"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {lignes.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">{filtres.actifs ? 'Aucune dépense ne correspond aux filtres.' : 'Aucune dépense.'}</td></tr>}
            {lignes.map((d) => (
              <tr key={d.id} className={`border-t border-border ${d.annule ? 'text-muted-foreground line-through' : ''}`}>
                <td className="px-3 py-1.5">{dateFr(d.date)}</td><td className="px-3 py-1.5">Bus {d.bus_numero}</td>
                <td className="px-3 py-1.5">{d.type_libelle}{d.description && ` — ${d.description}`}<div className="text-xs text-muted-foreground">{d.numero}</div></td>
                <td className="chiffres whitespace-nowrap px-3 py-1.5 text-right font-semibold">{fcfa(d.montant)}</td>
                <td className="px-2 py-1.5 text-right whitespace-nowrap">
                  <BoutonRecu numero={d.numero} charger={() => api.pdf(`/finance/transports/${d.id}/recu.pdf`)} />
                  {responsable && !d.annule && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDialogue({ annuler: d })}>Annuler</Button>}
                </td>
              </tr>
            ))}
          </tbody>
          {lignes.length > 0 && (
            <tfoot><tr className="border-t border-border bg-muted/30 font-semibold">
              <td colSpan={3} className="px-3 py-2">Total{filtres.actifs ? ' filtré' : ''} (hors annulées)</td>
              <td className="chiffres whitespace-nowrap px-3 py-2 text-right">{fcfa(total)}</td><td />
            </tr></tfoot>
          )}
        </table>
      </div>
      )}
      {dialogue === 'nouvelle' && <DepenseDialog onFermer={() => setDialogue(null)} onCree={(d) => { rafraichir(); toast({ title: 'Dépense enregistrée', description: d.numero }); }} />}
      {dialogue?.annuler && <MotifDialog titre="Annuler cette dépense ?" libelleBouton="Annuler la dépense" description={`${fcfa(dialogue.annuler.montant)} — Bus ${dialogue.annuler.bus_numero}`}
        onFermer={() => setDialogue(null)}
        envoyer={async (motif) => { await api.annulerDepense(dialogue.annuler.id, motif); rafraichir(); toast({ title: 'Dépense annulée' }); }} />}
    </div>
  );
}
