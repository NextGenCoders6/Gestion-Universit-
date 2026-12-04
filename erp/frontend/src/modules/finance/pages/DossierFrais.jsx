/** Dossier de frais : échéancier, paiements, encaissement, reçus ; ajustement et annulations (responsable). */
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from '@/components/ui/icons';
import BoutonRecu from '@/components/shared/BoutonRecu';
import { useEcranEtroit } from '@/hooks/useMediaQuery';
import EtatRequete from '@/components/shared/EtatRequete';
import PageHeader from '@/components/shared/PageHeader';
import { ToastAction } from '@/components/ui/toast';
import { useToast } from '@/hooks/use-toast';
import { moisFr } from '@/lib/dates';
import * as api from '../api';
import { BadgeEcheance, BadgeStatut } from '../components/Badges';
import { MontantDialog, MotifDialog, PaiementDialog } from '../components/Dialogues';
import EcheancierDialog from '../components/EcheancierDialog';
import { useEstResponsableFinance } from '../hooks';
import { dateFr, fcfa, STATUTS_FRAIS } from '../lib/format';

export default function DossierFrais() {
  const { id } = useParams();
  const client = useQueryClient();
  const { toast } = useToast();
  const responsable = useEstResponsableFinance();
  const etroit = useEcranEtroit();
  const dossier = useQuery({ queryKey: ['finance', 'dossier', id], queryFn: () => api.dossierFrais(id) });
  const [dialogue, setDialogue] = useState(null);
  const rafraichir = () => client.invalidateQueries({ queryKey: ['finance'] });
  if (dossier.isLoading || dossier.isError) return <EtatRequete requete={dossier} lignes={4}>{() => null}</EtatRequete>;
  const d = dossier.data;
  return (
    <div className="space-y-4">
      <Link to=".." relative="path" className="inline-flex min-h-6 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Tous les dossiers</Link>
      <PageHeader titre={d.nom_complet} description={`Matricule ${d.matricule}, ${d.classe_libelle}`}>
        <Button className="w-full sm:w-auto" onClick={() => setDialogue('paiement')} disabled={d.reste <= 0}>Encaisser un paiement</Button>
        {responsable && <Button variant="outline" onClick={() => setDialogue('montant')}>Ajuster le montant</Button>}
        {responsable && d.echeances.length > 0 && <Button variant="outline" onClick={() => setDialogue('echeancier')}>Adapter l’échéancier</Button>}
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="carte p-3"><p className="text-xs text-muted-foreground">Montant dû</p><p className="chiffres text-base font-semibold sm:text-lg">{fcfa(d.montant_du)}{d.montant_ajuste && <span className="ml-1 text-xs font-normal text-muted-foreground">(ajusté)</span>}</p></div>
        <div className="carte p-3"><p className="text-xs text-muted-foreground">Payé</p><p className="chiffres text-base font-semibold sm:text-lg">{fcfa(d.montant_paye)}</p></div>
        <div className="carte p-3"><p className="text-xs text-muted-foreground">Reste</p><p className="chiffres text-base font-semibold sm:text-lg">{fcfa(d.reste)}</p>{d.trop_percu > 0 && <p className="text-xs text-warning">Trop-perçu : {fcfa(d.trop_percu)}</p>}</div>
        <div className="carte p-3"><p className="text-xs text-muted-foreground">Situation</p>
          {d.sans_tarif ? <BadgeStatut libelle="Sans tarif" alerte /> : d.en_retard ? <BadgeStatut libelle={`En retard : ${fcfa(d.montant_en_retard)}`} alerte /> : <BadgeStatut libelle={STATUTS_FRAIS[d.statut]} ok={d.statut === 'paye'} />}</div>
      </div>
      <section className="carte p-4">
        <h2 className="titre-carte mb-2">Échéancier{d.echeancier_adapte && <span className="ml-2 text-xs font-normal text-muted-foreground">adapté</span>}</h2>
        {d.echeances.length === 0 ? <p className="text-sm text-muted-foreground">Pas d’échéancier (aucun montant dû).</p> : etroit ? (
          <ul className="divide-y divide-border">{d.echeances.map((e) => (
            <li key={e.numero} aria-label={moisFr(e.mois)} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium first-letter:uppercase">{moisFr(e.mois)}</p>
                <p className="text-xs text-muted-foreground">Avant le {dateFr(e.date_limite)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="chiffres text-sm font-semibold">{e.paye > 0 && e.paye < e.montant ? `${fcfa(e.paye)} / ` : ''}{fcfa(e.montant)}</span>
                <BadgeEcheance etat={e.etat} />
              </div>
            </li>))}</ul>
        ) : (
          <div className="overflow-x-auto"><table className="w-full min-w-[32rem] text-sm">
            <thead className="text-xs text-muted-foreground"><tr><th className="py-1 pr-3 text-left">Mois couvert</th><th className="pr-3 text-left">À payer avant le</th><th className="pr-3 text-right">Mensualité</th><th className="pr-3 text-right">Payé</th><th className="text-center">État</th></tr></thead>
            <tbody>{d.echeances.map((e) => (
              <tr key={e.numero} aria-label={moisFr(e.mois)} className="border-t border-border">
                <td className="whitespace-nowrap py-1.5 pr-3">{moisFr(e.mois)}</td><td className="whitespace-nowrap pr-3">{dateFr(e.date_limite)}</td>
                <td className="whitespace-nowrap pr-3 text-right">{fcfa(e.montant)}</td><td className="whitespace-nowrap pr-3 text-right">{fcfa(e.paye)}</td>
                <td className="text-center"><BadgeEcheance etat={e.etat} /></td>
              </tr>))}</tbody>
          </table></div>
        )}
      </section>
      <section className="carte p-4">
        <h2 className="titre-carte mb-2">Paiements</h2>
        {d.paiements.length === 0 && <p className="text-sm text-muted-foreground">Aucun paiement.</p>}
        <ul className="divide-y divide-border">{d.paiements.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`chiffres font-semibold ${p.annule ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                  {fcfa(p.montant)} <span className="font-normal">en {p.mode_libelle.toLowerCase()}</span>
                </span>
                {p.annule && <BadgeStatut libelle="Annulé" alerte />}
              </p>
              <p className="text-xs text-muted-foreground">
                Le {dateFr(p.date)}, reçu {p.numero}{p.reference && `, réf. ${p.reference}`}
              </p>
              {p.annule && <p className="text-xs text-destructive">Annulé : {p.motif_annulation}</p>}
            </div>
            <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto">
              <BoutonRecu numero={p.numero} charger={() => api.pdf(`/finance/paiements/${p.id}/recu.pdf`)} />
              {responsable && (
                <span className="w-[4.5rem] text-right">
                  {!p.annule && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDialogue({ annuler: p })}>Annuler</Button>}
                </span>
              )}
            </div>
          </li>))}</ul>
      </section>
      {dialogue === 'paiement' && (
        <PaiementDialog titre={`Encaisser — ${d.nom_complet}`} reste={d.reste} onFermer={() => setDialogue(null)}
          envoyer={async (v) => {
            const r = await api.encaisser(d.id, { montant: v.montant, mode: v.mode, date: v.date || null, reference: v.reference });
            rafraichir();
            toast({
              title: 'Paiement enregistré', description: `${fcfa(r.paiement.montant)}, reçu ${r.paiement.numero}`,
              action: <ToastAction altText={`Télécharger le reçu ${r.paiement.numero}`} onClick={() => api.telecharger(`/finance/paiements/${r.paiement.id}/recu.pdf`, `recu-${r.paiement.numero}.pdf`).catch(() => {})}>Reçu</ToastAction>,
            });
          }} />
      )}
      {dialogue === 'montant' && (
        <MontantDialog titre="Ajuster le montant dû" valeur={d.montant_du} onFermer={() => setDialogue(null)}
          description="Le tarif ne changera plus ce dossier. L’échéancier est redistribué sur les mêmes mois."
          envoyer={async (m) => { await api.ajusterFrais(d.id, m); rafraichir(); toast({ title: 'Montant ajusté' }); }} />
      )}
      {dialogue === 'echeancier' && (
        <EcheancierDialog dossier={d} onFermer={() => setDialogue(null)}
          envoyer={async (l) => { await api.adapterEcheancier(d.id, l); rafraichir(); toast({ title: 'Échéancier adapté' }); }} />
      )}
      {dialogue?.annuler && (
        <MotifDialog titre="Annuler ce paiement ?" description={`${fcfa(dialogue.annuler.montant)} du ${dateFr(dialogue.annuler.date)} — une écriture inverse sera ajoutée au journal.`}
          onFermer={() => setDialogue(null)}
          envoyer={async (motif) => { await api.annulerPaiement(dialogue.annuler.id, motif); rafraichir(); toast({ title: 'Paiement annulé' }); }} />
      )}
    </div>
  );
}
