/** Fiche d'une séance et ses actions (publier, dépublier, reporter, annuler, modifier, supprimer). */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import ErreurFormulaire from '@/components/shared/ErreurFormulaire';
import Pastille from '@/components/shared/Pastille';
import { useToast } from '@/hooks/use-toast';
import { useNomsFilieres } from '@/hooks/useNomsFilieres';
import { confirmer } from '@/lib/confirmer';
import { erreursServeur } from '@/lib/erreurs';
import { formatDate } from '@/lib/utils';
import * as api from '../api';
import { STATUT_LABELS, TON_STATUT_SEANCE } from '../lib/constantes';

const LIBELLE_TYPE = { CM: 'Cours magistral', TD: 'Travaux dirigés', TP: 'Travaux pratiques' };
const minutes = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };
const duree = (debut, fin) => {
  const min = minutes(fin) - minutes(debut);
  return min % 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min / 60} h`;
};
const jourLong = (iso) => {
  const [a, m, j] = String(iso).slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(a, m - 1, j));
};

function Info({ libelle, children }) {
  return (
    <>
      <dt className="text-muted-foreground">{libelle}</dt>
      <dd className="min-w-0 text-foreground">{children}</dd>
    </>
  );
}

export default function SeanceDetailsDialog({ seance, peutGerer, onFermer, onModifier }) {
  const client = useQueryClient();
  const { toast } = useToast();
  const { nomClasse } = useNomsFilieres();
  const [report, setReport] = useState(null);
  const [erreur, setErreur] = useState(null);

  const action = useMutation({
    mutationFn: ({ fn }) => fn(),
    onSuccess: (_, { message }) => {
      client.invalidateQueries({ queryKey: ['edt'] });
      toast({ title: message });
      setReport(null);
      onFermer();
    },
    onError: (e) => {
      const { champs, global } = erreursServeur(e);
      setErreur(Object.values(champs)[0] ?? global);
    },
  });

  if (!seance) return null;
  const { jour, debut, fin } = seance.creneau_effectif;
  const lancer = (fn, message) => { setErreur(null); action.mutate({ fn, message }); };
  const modifiable = ['brouillon', 'Confirmée'].includes(seance.statut);
  const fermer = () => { setReport(null); setErreur(null); onFermer(); };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) fermer(); }}>
      <DialogContent className="gap-5 overflow-x-hidden p-6 sm:max-w-xl">
        <DialogHeader className="pr-8">
          <DialogTitle className="text-xl">{seance.ec_libelle ?? seance.ec_code}</DialogTitle>
          <DialogDescription>
            {seance.libelle || `${seance.ec_code}, ${nomClasse(seance.classe_libelle)}`}
          </DialogDescription>
        </DialogHeader>

        <dl className="grid grid-cols-[7.5rem_1fr] gap-x-4 gap-y-2.5 text-sm">
          <Info libelle="Statut">
            <Pastille ton={TON_STATUT_SEANCE[seance.statut]}>{STATUT_LABELS[seance.statut] ?? seance.statut}</Pastille>
          </Info>
          <Info libelle="Date"><span className="first-letter:uppercase">{jourLong(jour)}</span></Info>
          <Info libelle="Horaire">
            <span className="chiffres">{debut} – {fin}</span>
            <span className="text-muted-foreground">, {duree(debut, fin)}</span>
          </Info>
          {seance.statut === 'Reportée' && (
            <Info libelle="Initialement">{formatDate(seance.date_seance)} à {seance.heure_debut}</Info>
          )}
          <Info libelle="Classe">{nomClasse(seance.classe_libelle)}</Info>
          <Info libelle="Enseignant">{seance.enseignant_nom || <span className="text-muted-foreground">Non assigné</span>}</Info>
          <Info libelle="Type">
            {LIBELLE_TYPE[seance.type_seance] ?? seance.type_seance}
            {seance.seance_liee ? <span className="text-muted-foreground">, cours mutualisé</span> : null}
          </Info>
        </dl>

        {peutGerer && report && (
          <div className="space-y-3 rounded-lg bg-muted/50 p-4">
            <p className="text-sm font-semibold text-foreground">Nouveau créneau</p>
            <div className="grid gap-3 sm:grid-cols-[1fr_7rem_7rem]">
              <div className="space-y-1.5">
                <Label htmlFor="date-report">Date</Label>
                <Input id="date-report" type="date" value={report.date_report}
                  onChange={(e) => setReport({ ...report, date_report: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="debut-report">Début</Label>
                <Input id="debut-report" type="time" value={report.heure_debut_report}
                  onChange={(e) => setReport({ ...report, heure_debut_report: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fin-report">Fin</Label>
                <Input id="fin-report" type="time" value={report.heure_fin_report}
                  onChange={(e) => setReport({ ...report, heure_fin_report: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setReport(null)}>Retour</Button>
              <Button size="sm" disabled={action.isPending}
                onClick={() => lancer(() => api.reporterSeance(seance.id, report), 'Séance reportée')}>
                Confirmer le report
              </Button>
            </div>
          </div>
        )}

        <ErreurFormulaire message={erreur} />

        {peutGerer && !report && (
          // Destructif à gauche, à l'écart ; actions courantes à droite, la principale en dernier.
          <DialogFooter className="-mx-6 -mb-6 px-6 py-4 sm:flex-wrap sm:items-center">
            <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
              disabled={action.isPending}
              onClick={async () => {
                const ok = await confirmer({ titre: 'Supprimer cette séance ?', description: 'Cette action est définitive.',
                  libelleConfirmer: 'Supprimer', destructif: true });
                if (ok) lancer(() => api.supprimerSeance(seance.id), 'Séance supprimée');
              }}>
              Supprimer
            </Button>
            {modifiable && (
              <Button size="sm" variant="outline" disabled={action.isPending}
                onClick={async () => {
                  const ok = await confirmer({ titre: 'Annuler cette séance ?',
                    description: 'Elle restera visible comme annulée dans le planning.', libelleConfirmer: 'Annuler la séance', destructif: true });
                  if (ok) lancer(() => api.modifierSeance(seance.id, { statut: 'Annulée' }), 'Séance annulée');
                }}>
                Annuler la séance
              </Button>
            )}
            {seance.statut === 'Confirmée' && (
              <>
                <Button size="sm" variant="outline" disabled={action.isPending}
                  onClick={() => lancer(() => api.depublierSeance(seance.id), 'Séance repassée en brouillon')}>
                  Dépublier
                </Button>
                <Button size="sm" variant="outline"
                  onClick={() => setReport({ date_report: jour, heure_debut_report: debut, heure_fin_report: fin })}>
                  Reporter
                </Button>
              </>
            )}
            {modifiable && <Button size="sm" variant="outline" onClick={() => onModifier(seance)}>Modifier</Button>}
            {seance.statut === 'brouillon' && (
              <Button size="sm" disabled={action.isPending}
                onClick={() => lancer(() => api.publierSeance(seance.id), 'Séance publiée')}>Publier</Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
