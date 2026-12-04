/** Accueil de l'étudiant, de l'urgent au détail : salutation et prochain cours, points à traiter,
 *  quatre indicateurs (moyenne, crédits, heures de la semaine, frais), puis la semaine jour par jour
 *  et les moyennes d'UE du dernier semestre délibéré. */
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, GraduationCap, MoneyRange } from '@/components/ui/icons';
import Indicateur from '@/components/shared/Indicateur';
import { enIso } from '@/lib/dates';
import { classeTon } from '@/lib/tons';
import { cn } from '@/lib/utils';
import { dateFr } from '@/modules/finance/lib/format';
import * as api from '../api';
import BandeauAlertes from './BandeauAlertes';
import {
  alertesEtudiant, bilanSemaine, creditsAnnee, debutFin, dernierResultat, dossierCourant, lundiDe, prochainesSeances,
  seancesDeLaSemaine, semaineAffichee,
} from './calculs';
import CarteProchainCours from './CarteProchainCours';
import DerniersResultats from './DerniersResultats';
import EnTeteAccueil from './EnTeteAccueil';
import FriseSemaine from './FriseSemaine';
import ListeCarte from './ListeCarte';
import { INDISPONIBLE } from './commun';

const nombre = (v) => Number(v ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: 0 });
const montantTexte = (v) => `${nombre(v)} FCFA`;

/** Montant en grand, unité en plus petit : la valeur tient sur une ligne dans les cartes étroites. */
const montant = (v) => (
  <>{nombre(v)}{' '}<span className="text-base font-medium text-muted-foreground">FCFA</span></>
);
/** « 10 / 30 » : le premier nombre en grand, le total en plus petit. */
const surTotal = (a, b, unite = '') => (
  <>{a}<span className="text-base font-medium text-muted-foreground"> / {b}{unite}</span></>
);

const moyenne = (v) => `${v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} /20`;
const heures = (v) => v.toLocaleString('fr-FR');
const libelleSemestre = (x) => (/^S\d+$/.test(x) ? `Semestre ${x.slice(1)}` : x);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** Moyenne en grand, décision en pastille (verte si admis, rouge sinon) et semestre à côté. */
function indicateurResultat(notes, r) {
  if (notes.isPending) return { valeur: '…' };
  if (notes.isError) return { valeur: '—', detail: INDISPONIBLE };
  if (!r) return { valeur: '—', detail: 'Pas encore de résultat délibéré.' };
  if (r.masque !== undefined) return { valeur: '—', detail: 'Résultats masqués.' };
  const admis = r.decision === 'ADMIS';
  return {
    valeur: moyenne(r.moyenne),
    detail: (
      <span className="flex flex-wrap items-center gap-2">
        <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', classeTon(admis ? 'vert' : 'rouge'))}>
          {r.decision}
        </span>
        {libelleSemestre(r.semestre)}
      </span>
    ),
  };
}

function indicateurCredits(notes) {
  if (notes.isPending) return { valeur: '…' };
  if (notes.isError) return { valeur: '—', detail: INDISPONIBLE };
  if (notes.data?.inscriptions?.[0]?.resultats_masques) return { valeur: '—', detail: 'Résultats masqués.' };
  const c = creditsAnnee(notes.data);
  if (!c) return { valeur: '—', detail: 'Pas encore de semestre délibéré.' };
  return { valeur: surTotal(c.obtenus, c.totaux), detail: `Année en cours, ${pluriel(c.semestres, 'semestre')} délibéré${c.semestres > 1 ? 's' : ''}` };
}

/** Une seule carte pour les frais : reste à payer, part payée en barre, puis l'échéance ou le retard. */
function indicateurFrais(frais, d) {
  if (frais.isPending) return { valeur: '…' };
  if (frais.isError) return { valeur: '—', detail: INDISPONIBLE };
  if (!d) return { valeur: '—', detail: 'Aucun dossier de frais.' };
  const part = d.montant_du > 0 ? Math.min(100, Math.round((d.montant_paye / d.montant_du) * 100)) : null;
  const p = d.prochaine_echeance;
  let suite = <p className="mt-2 text-xs text-muted-foreground">Aucune échéance à venir.</p>;
  if (d.en_retard) {
    suite = <p className="mt-2 text-xs font-medium text-destructive">Mensualité en retard : {montantTexte(d.montant_en_retard)}</p>;
  } else if (p) {
    suite = (
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        Prochaine échéance : <span className="chiffres font-medium text-foreground">{montantTexte(p.montant - p.paye)}</span>
        {' '}avant le {dateFr(p.date_limite)}
      </p>
    );
  }
  return {
    valeur: montant(d.reste),
    ton: d.en_retard ? 'danger' : 'module',
    detail: part === null ? null : `${part} % payés`,
    enfants: (
      <>
        {part !== null && (
          <div role="img" aria-label={`${part} % payés`} className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-1.5 rounded-full bg-primary" style={{ width: `${part}%` }} />
          </div>
        )}
        {suite}
      </>
    ),
  };
}

export default function AccueilEtudiant() {
  const maintenant = new Date();
  // Une requête de trois semaines à partir du lundi courant : la semaine affichée (courante ou suivante)
  // et les 14 prochains jours pour la carte « Prochain cours ».
  const lundi = lundiDe(maintenant);
  const fenetre = { debut: enIso(lundi), fin: enIso(new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + 20)) };

  const notes = useQuery({ queryKey: ['moi', 'notes'], queryFn: api.mesNotes });
  const cours = useQuery({ queryKey: ['moi', 'planning-etudiant', fenetre],
    queryFn: () => api.monPlanningEtudiant({ date_debut: fenetre.debut, date_fin: fenetre.fin }) });
  const frais = useQuery({ queryKey: ['moi', 'frais'], queryFn: api.mesFrais });

  const r = notes.data ? dernierResultat(notes.data) : null;
  const dossier = frais.data ? dossierCourant(frais.data) : null;
  const alertes = alertesEtudiant({ dossier, notes: notes.data, maintenant });

  // Tant que les cours ne sont pas chargés, on reste sur la semaine en cours (pas de bascule visible).
  const semaine = cours.data ? semaineAffichee(maintenant, cours.data) : { lundi, prochaine: false };
  const seancesSemaine = seancesDeLaSemaine(cours.data, semaine.lundi);
  const bilan = bilanSemaine(seancesSemaine, maintenant);
  const debutSemaine = dateFr(enIso(semaine.lundi));
  let indicateurHeures = { valeur: surTotal(heures(bilan.faites), heures(bilan.prevues), ' h'), detail: `Faites sur prévues cette semaine` };
  if (cours.isPending) indicateurHeures = { valeur: '…' };
  else if (cours.isError) indicateurHeures = { valeur: '—', detail: INDISPONIBLE };
  else if (semaine.prochaine) indicateurHeures = { valeur: `${heures(bilan.prevues)} h`, detail: `Semaine prochaine, du ${debutSemaine.slice(0, 5)}` };

  const limite = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + 15);
  const prochains = prochainesSeances(cours.data, maintenant).filter((x) => debutFin(x).debut < limite);

  const ues = r && r.masque === undefined ? r.ues : [];
  let videResultats = false;
  if (!r) videResultats = 'Pas encore de résultat délibéré.';
  else if (r.masque !== undefined) videResultats = r.masque || 'Résultats masqués.';
  else if (ues.length === 0) videResultats = 'Aucune moyenne d’UE pour ce semestre.';

  return (
    <div className="space-y-6">
      <div className="grid items-center gap-4 lg:grid-cols-2">
        <EnTeteAccueil />
        <CarteProchainCours seance={prochains[0]} maintenant={maintenant} chargement={cours.isPending || cours.isError} />
      </div>
      <BandeauAlertes alertes={alertes} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicateur libelle="Dernière moyenne" icone={GraduationCap} lien="/moi/notes" {...indicateurResultat(notes, r)} />
        <Indicateur libelle="Crédits obtenus" icone={CheckCircle2} lien="/moi/notes" {...indicateurCredits(notes)} />
        <Indicateur libelle="Heures de cours" icone={CalendarDays}
          lien="/moi/planning" {...indicateurHeures} />
        <Indicateur libelle="Reste à payer" icone={MoneyRange} lien="/moi/frais" {...indicateurFrais(frais, dossier)} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ListeCarte titre={semaine.prochaine ? 'Semaine prochaine' : 'Cette semaine'} lien="/moi/planning" libelleLien="Emploi du temps"
            chargement={cours.isPending} erreur={cours.isError && INDISPONIBLE}
            vide={seancesSemaine.length === 0 && `Aucun cours prévu ${semaine.prochaine ? 'la semaine prochaine' : 'cette semaine'}.`}>
            <FriseSemaine seances={seancesSemaine} lundi={semaine.lundi} maintenant={maintenant} />
          </ListeCarte>
        </div>
        <ListeCarte titre={r?.semestre ? `Résultats du ${libelleSemestre(r.semestre).toLowerCase()}` : 'Derniers résultats'}
          lien="/moi/notes" libelleLien="Détail" chargement={notes.isPending}
          erreur={notes.isError && INDISPONIBLE} vide={videResultats}>
          <DerniersResultats ues={ues} />
        </ListeCarte>
      </div>
    </div>
  );
}
