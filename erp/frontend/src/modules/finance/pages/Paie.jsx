/** Paie des enseignants ou du personnel : génération du mois, paiements, reçus, ajustements. */
import { useState } from 'react';
import { moisFr } from '@/lib/dates';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import BoutonRecu from '@/components/shared/BoutonRecu';
import { LigneMobile, ListeMobile } from '@/components/shared/ListeMobile';
import { useEcranEtroit } from '@/hooks/useMediaQuery';
import PageHeader from '@/components/shared/PageHeader';
import Selecteur from '@/components/shared/Selecteur';
import { useToast } from '@/hooks/use-toast';
import { messageErreur } from '@/lib/erreurs';
import * as api from '../api';
import { BadgeStatut } from '../components/Badges';
import { MontantDialog, MotifDialog, PaiementDialog } from '../components/Dialogues';
import { useEstResponsableFinance } from '../hooks';
import { dateFr, fcfa, moisCourant, STATUTS_PAIE } from '../lib/format';
import { CellulePersonne } from '@/components/shared/AvatarInitiales';
import { pluriel } from '@/lib/texte';

function Paiements({ ligne, responsable, onAnnuler }) {
  const detail = useQuery({ queryKey: ['finance', 'ligne-paie', ligne.id], queryFn: () => api.lignePaie(ligne.id) });
  return (
    <ul className="space-y-1 py-1">{(detail.data?.paiements ?? []).map((p) => (
      <li key={p.id} className={`flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-1 text-xs ${p.annule ? 'text-muted-foreground line-through' : ''}`}>
        <span>{dateFr(p.date)} : {fcfa(p.montant)} en {p.mode_libelle.toLowerCase()}, reçu {p.numero}</span>
        <span className="flex gap-1">
          <BoutonRecu size="xs" numero={p.numero} charger={() => api.pdf(`/finance/paiements-paie/${p.id}/recu.pdf`)} />
          {responsable && !p.annule && <Button size="xs" variant="ghost" className="text-destructive" onClick={() => onAnnuler(p)}>Annuler</Button>}
        </span>
      </li>))}</ul>
  );
}

export default function Paie({ role, titre }) {
  const client = useQueryClient();
  const { toast } = useToast();
  const responsable = useEstResponsableFinance();
  const etroit = useEcranEtroit();
  const [mois, setMois] = useState(moisCourant());
  const [filtre, setFiltre] = useState({ origine: '', statut: '' });
  const [dialogue, setDialogue] = useState(null);
  const [ouverte, setOuverte] = useState(null);
  // Les salaires du mois choisi, et toujours toutes les vacations (sans mois) : aucune ne disparaît de la liste.
  const parMois = !/^\d{4}-\d{2}$/.test(mois) ? {}
    : filtre.origine === 'salaire' ? { mois, origine: 'salaire' } : { mois, avec_vacations: 'true' };
  const requete = { role, page_size: 200, ...(filtre.origine === 'vacation' ? { origine: 'vacation' } : parMois),
    ...(filtre.statut ? { statut: filtre.statut } : {}) };
  const liste = useQuery({ queryKey: ['finance', 'paie', requete], queryFn: () => api.listerPaie(requete), placeholderData: keepPreviousData });
  const rafraichir = () => client.invalidateQueries({ queryKey: ['finance'] });
  const generer = async () => {
    try {
      const r = await api.genererPaie(mois);
      rafraichir();
      toast({ title: `Paie de ${moisFr(r.mois)}`, description: `${pluriel(r.creees, 'ligne créée', 'lignes créées')}, ${pluriel(r.existantes, 'déjà présente', 'déjà présentes')}.` });
    } catch (e) { toast({ title: 'Génération impossible', description: messageErreur(e), variant: 'destructive' }); }
  };
  const lignes = liste.data?.results ?? [];
  return (
    <div className="space-y-4">
      <PageHeader titre={titre} description="Salaires mensuels des permanents et vacations confirmées par la faculté." />
      <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        <div className="col-span-2 flex items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1.5 sm:flex-none"><Label htmlFor="mois">Mois</Label><Input id="mois" type="month" value={mois} onChange={(e) => setMois(e.target.value)} className="sm:w-44" /></div>
          {responsable && <Button className="h-10" onClick={generer} disabled={!/^\d{4}-\d{2}$/.test(mois)}>Générer la paie</Button>}
        </div>
        <Selecteur id="origine" label="Origine" vide="Toutes" valeur={filtre.origine} className="sm:w-44"
          options={[{ valeur: 'salaire', libelle: 'Salaires' }, { valeur: 'vacation', libelle: 'Vacations' }]} onChange={(v) => setFiltre((f) => ({ ...f, origine: v }))} />
        <Selecteur id="statut" label="Statut" vide="Tous" valeur={filtre.statut} className="sm:w-44"
          options={Object.entries(STATUTS_PAIE).map(([valeur, libelle]) => ({ valeur, libelle }))} onChange={(v) => setFiltre((f) => ({ ...f, statut: v }))} />
      </div>
      {etroit ? (
        <ListeMobile vide="Aucune ligne de paie.">
          {lignes.map((l) => (
            <LigneMobile key={l.id} titre={l.nom_complet}
              sousTitre={l.origine === 'salaire' ? `Salaire ${moisFr(l.mois)}` : l.libelle.replace(/^Vacation — [^,]+, /, 'Vacation — ')}
              montant={<>{fcfa(l.montant_du)}{l.montant_paye > 0 && l.reste > 0 && <span className="block text-xs font-normal text-muted-foreground">payé {fcfa(l.montant_paye)}</span>}</>}
              details={<BadgeStatut libelle={STATUTS_PAIE[l.statut]} ok={l.statut === 'paye'} />}
              actions={<>
                {responsable && l.montant_paye <= 0 && <Button size="sm" variant="ghost" onClick={() => setDialogue({ ajuster: l })}>Ajuster</Button>}
                <Button size="sm" variant="outline" aria-expanded={ouverte === l.id} onClick={() => setOuverte(ouverte === l.id ? null : l.id)}>Paiements</Button>
                {responsable && l.reste > 0 && <Button size="sm" onClick={() => setDialogue({ payer: l })}>Payer</Button>}
              </>}>
              {ouverte === l.id && <div className="rounded-lg bg-muted/40 px-3"><Paiements ligne={l} responsable={responsable} onAnnuler={(p) => setDialogue({ annuler: p })} /></div>}
            </LigneMobile>
          ))}
        </ListeMobile>
      ) : (
      <div className="carte overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-muted/50 text-xs font-semibold text-muted-foreground"><tr>
            <th className="px-3 py-2 text-left">Bénéficiaire</th><th className="px-3 py-2 text-left">Objet</th><th className="px-2 py-2">Payé / dû</th><th className="px-2 py-2">Statut</th><th className="relative px-2 py-2"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {lignes.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">Aucune ligne de paie.</td></tr>}
            {lignes.map((l) => [
              <tr key={l.id} className="border-t border-border">
                <td className="px-3 py-2"><CellulePersonne nom={l.nom_complet} /></td>
                <td className="px-3 py-1.5">{l.origine === 'salaire' ? `Salaire ${moisFr(l.mois)}` : l.libelle.replace(/^Vacation — [^,]+, /, 'Vacation — ')}</td>
                <td className="chiffres whitespace-nowrap px-2 py-1.5 text-center">{fcfa(l.montant_paye)} / {fcfa(l.montant_du)}</td>
                <td className="px-2 py-1.5 text-center"><BadgeStatut libelle={STATUTS_PAIE[l.statut]} ok={l.statut === 'paye'} /></td>
                <td className="px-2 py-1.5 text-right whitespace-nowrap">
                  <Button size="sm" variant="ghost" onClick={() => setOuverte(ouverte === l.id ? null : l.id)}>Paiements</Button>
                  {responsable && l.reste > 0 && <Button size="sm" onClick={() => setDialogue({ payer: l })}>Payer</Button>}
                  {responsable && l.montant_paye <= 0 && <Button size="sm" variant="ghost" onClick={() => setDialogue({ ajuster: l })}>Ajuster</Button>}
                </td>
              </tr>,
              ouverte === l.id && <tr key={`p-${l.id}`}><td colSpan={5} className="bg-muted/20 px-6"><Paiements ligne={l} responsable={responsable} onAnnuler={(p) => setDialogue({ annuler: p })} /></td></tr>,
            ])}
          </tbody>
        </table>
      </div>
      )}
      {dialogue?.payer && (
        <PaiementDialog titre={`Payer — ${dialogue.payer.nom_complet}`} reste={dialogue.payer.reste} libelleBouton="Payer" onFermer={() => setDialogue(null)}
          envoyer={async (v) => {
            const r = await api.payer(dialogue.payer.id, { montant: v.montant, mode: v.mode, date: v.date || null, reference: v.reference });
            rafraichir();
            toast({ title: 'Paiement enregistré', description: `${fcfa(r.paiement.montant)}, reçu ${r.paiement.numero}` });
          }} />
      )}
      {dialogue?.ajuster && (
        <MontantDialog titre="Ajuster le montant dû" valeur={dialogue.ajuster.montant_du} onFermer={() => setDialogue(null)}
          description="Possible tant qu’aucun paiement n’est enregistré."
          envoyer={async (m) => { await api.ajusterPaie(dialogue.ajuster.id, m); rafraichir(); toast({ title: 'Montant ajusté' }); }} />
      )}
      {dialogue?.annuler && (
        <MotifDialog titre="Annuler ce paiement ?" description={`${fcfa(dialogue.annuler.montant)} du ${dateFr(dialogue.annuler.date)}`} onFermer={() => setDialogue(null)}
          envoyer={async (motif) => { await api.annulerPaiementPaie(dialogue.annuler.id, motif); rafraichir(); toast({ title: 'Paiement annulé' }); }} />
      )}
    </div>
  );
}
