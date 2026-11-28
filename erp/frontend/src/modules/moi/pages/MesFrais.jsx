/** Situation des frais de l'étudiant : reste à payer, prochaine échéance, échéancier en tuiles, paiements et reçus. */
import { useState } from 'react';
import { moisFr } from '@/lib/dates';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { AlertTriangle, CheckCircle2, Clock, Download } from '@/components/ui/icons';
import EtatRequete from '@/components/shared/EtatRequete';
import PageHeader from '@/components/shared/PageHeader';
import Pastille from '@/components/shared/Pastille';
import { BadgeEcheance } from '@/modules/finance/components/Badges';
import { dateFr, fcfa } from '@/modules/finance/lib/format';
import { cn } from '@/lib/utils';
import * as api from '../api';

const moisCourt = (aaaamm) => {
  const [a, m] = String(aaaamm).split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(new Date(a, m - 1, 1));
};

/** Jours entiers entre aujourd'hui et une date limite 'YYYY-MM-DD' (négatif si dépassée). */
function joursRestants(dateLimite, aujourdhui = new Date()) {
  const [a, m, j] = String(dateLimite).slice(0, 10).split('-').map(Number);
  const debut = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());
  return Math.round((new Date(a, m - 1, j) - debut) / 86_400_000);
}

const delai = (n) => (n > 1 ? `dans ${n} jours` : n === 1 ? 'demain' : n === 0 ? 'aujourd’hui' : `dépassée de ${-n} jour${n < -1 ? 's' : ''}`);

/** Carte de droite : retard, prochaine échéance ou frais soldés. */
function Echeance({ d }) {
  const p = d.prochaine_echeance;
  if (d.en_retard) {
    return (
      <div role="alert" className="flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-destructive"><AlertTriangle className="size-4" /> Une mensualité en retard</p>
        <p className="chiffres text-2xl font-semibold text-foreground">{fcfa(d.montant_en_retard)}</p>
        <p className="text-sm text-foreground">À régler au plus vite auprès de la caisse.</p>
      </div>
    );
  }
  if (p) {
    const n = joursRestants(p.date_limite);
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-warning/30 bg-warning/10 p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-warning"><Clock className="size-4" /> Prochaine échéance · {delai(n)}</p>
        <p className="chiffres text-2xl font-semibold text-foreground">{fcfa(p.montant - p.paye)}</p>
        <p className="text-sm text-foreground">Mensualité de {moisFr(p.mois)}, avant le {dateFr(p.date_limite)}.</p>
      </div>
    );
  }
  if (d.montant_du > 0) {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/10 p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-primary"><CheckCircle2 className="size-4" /> Frais de l’année soldés</p>
        <p className="text-sm text-foreground">Aucune mensualité ne reste à régler.</p>
      </div>
    );
  }
  return null;
}

/** Une mensualité de l'échéancier. La prochaine à régler est mise en avant. */
function Tuile({ e, prochaine }) {
  const payee = e.etat === 'payee';
  return (
    <li
      aria-current={prochaine ? 'step' : undefined}
      className={cn(
        'flex flex-col gap-1 rounded-xl border p-3',
        payee && 'border-transparent bg-primary/10',
        e.etat === 'en_retard' && 'border-destructive/40 bg-destructive/10',
        prochaine && 'border-2 border-warning bg-warning/10',
        !payee && e.etat !== 'en_retard' && !prochaine && 'border-border bg-card',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold capitalize text-foreground">{moisCourt(e.mois)}</span>
        {payee && <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />}
        {prochaine && <Clock className="size-4 text-warning" aria-hidden="true" />}
      </div>
      <span className="chiffres text-sm font-medium text-foreground">{fcfa(e.montant)}</span>
      <span className="text-xs text-muted-foreground">
        {payee ? 'Payée' : e.etat === 'partielle' ? `${fcfa(e.paye)} payés` : `avant le ${dateFr(e.date_limite)}`}
      </span>
      {!payee && <span className="sr-only"><BadgeEcheance etat={e.etat} /></span>}
    </li>
  );
}

function Dossier({ d }) {
  const p = d.prochaine_echeance;
  const [erreurRecu, setErreurRecu] = useState(null);
  const recu = async (x) => {
    setErreurRecu(null);
    try { await api.telechargerRecu(x); } catch { setErreurRecu(`Le reçu ${x.numero} n’a pas pu être téléchargé. Réessayez plus tard.`); }
  };
  const part = d.montant_du > 0 ? Math.min(1, d.montant_paye / d.montant_du) : 0;
  const payees = d.echeances.filter((e) => e.etat === 'payee').length;

  return (
    <section className="space-y-4" aria-label={d.classe_libelle}>
      <div className="grid gap-4 lg:grid-cols-[1fr_24rem]">
        <div className="carte flex flex-col gap-3 p-5">
          <h2 className="titre-carte">{d.classe_libelle}</h2>
          <p className="text-sm text-muted-foreground">Reste à payer</p>
          <p className="chiffres text-3xl font-semibold text-foreground">{fcfa(d.reste)}</p>
          <div
            role="progressbar" aria-label="Part des frais réglée" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}
            className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${part * 100}%` }} />
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <span className="font-semibold text-primary">{fcfa(d.montant_paye)} payés ({Math.round(part * 100)} %)</span>
            <span className="text-muted-foreground">Total {fcfa(d.montant_du)}</span>
          </div>
        </div>
        <Echeance d={d} />
      </div>

      {d.echeances.length > 0 && (
        <div className="carte space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="titre-carte">Échéancier</h3>
            <div className="flex gap-2">
              <Pastille ton="vert">{payees} payée{payees > 1 ? 's' : ''}</Pastille>
              <Pastille ton="gris">{d.echeances.length - payees} restante{d.echeances.length - payees > 1 ? 's' : ''}</Pastille>
            </div>
          </div>
          <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {d.echeances.map((e) => <Tuile key={e.numero} e={e} prochaine={!d.en_retard && p?.numero === e.numero} />)}
          </ol>
        </div>
      )}

      <div className="carte p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="titre-carte">Mes paiements</h3>
          {d.paiements.length > 0 && <span className="text-sm text-muted-foreground">{d.paiements.length} paiement{d.paiements.length > 1 ? 's' : ''}</span>}
        </div>
        {d.paiements.length === 0 && <p className="text-sm text-muted-foreground">Aucun paiement enregistré.</p>}
        <ul className="divide-y divide-border">{d.paiements.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3 py-3">
            <span className="rounded-lg bg-primary/10 p-2"><CheckCircle2 className="size-4 text-primary" aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <p className="chiffres text-sm font-semibold text-foreground">{fcfa(x.montant)} · {x.mode_libelle}</p>
              <p className="text-xs text-muted-foreground">{dateFr(x.date)} · reçu {x.numero}</p>
            </div>
            <Button size="sm" variant="outline" aria-label={`Reçu ${x.numero}`} onClick={() => recu(x)}><Download /> Télécharger le reçu</Button>
          </li>))}</ul>
        {erreurRecu && <p role="alert" className="mt-2 text-sm text-destructive">{erreurRecu}</p>}
      </div>
    </section>
  );
}

export default function MesFrais() {
  const frais = useQuery({ queryKey: ['moi', 'frais'], queryFn: api.mesFrais });
  return (
    <div className="space-y-4">
      <PageHeader titre="Mes frais" description="Frais de scolarité payables par mensualités : chaque mois écoulé se règle avant sa date limite." />
      <EtatRequete requete={frais}>
        {(dossiers) => (dossiers.length === 0
          ? <p className="text-sm text-muted-foreground">Aucun dossier de frais.</p>
          : dossiers.map((d) => <Dossier key={d.id} d={d} />))}
      </EtatRequete>
    </div>
  );
}
