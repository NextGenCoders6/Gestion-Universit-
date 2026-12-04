import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BarChart3, CalendarClock, ChevronRight, GraduationCap, Users } from '@/components/ui/icons';
import { CellulePersonne } from '@/components/shared/AvatarInitiales';
import { Anneau } from '@/components/shared/Graphiques';
import EtatRequete from '@/components/shared/EtatRequete';
import Indicateur from '@/components/shared/Indicateur';
import PageHeader from '@/components/shared/PageHeader';
import * as api from '../api';
import GraphiqueTresorerie from '../components/GraphiqueTresorerie';
import { fcfa } from '../lib/format';
import { pluriel, pourcentage } from '@/lib/texte';
import { classeTon } from '@/lib/tons';
import { classeCourte } from '@/lib/classe';

export default function TableauDeBord() {
  const tableau = useQuery({ queryKey: ['finance', 'tableau'], queryFn: () => api.tableauDeBord() });
  const annee = tableau.data?.annee_libelle;
  return (
    <div className="space-y-6">
      <PageHeader titre="Tableau de bord" description={annee ? `Trésorerie, frais et paie de l’année ${annee}.` : 'Trésorerie, frais et paie.'} />
      <EtatRequete requete={tableau} lignes={4}>{(d) => <Contenu d={d} />}</EtatRequete>
    </div>
  );
}

function Contenu({ d }) {
  const alertes = [
    d.dossiers_sans_tarif > 0 && { texte: `${pluriel(d.dossiers_sans_tarif, 'dossier')} à 0 faute de tarif pour leur niveau (Paramètres → Tarifs).`, lien: '../frais', ton: 'ambre' },
    d.trop_percus > 0 && { texte: `${pluriel(d.trop_percus, 'trop-perçu')} : ${fcfa(d.montant_trop_percu)}.`, lien: '../frais', ton: 'ambre' },
  ].filter(Boolean);
  const reste = Math.max(0, d.frais_attendus - d.frais_encaisses - d.montant_en_retard);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Indicateur libelle="Solde de l’année" valeur={fcfa(d.solde)} icone={BarChart3} ton="primary"
          detail={`${fcfa(d.recettes)} de recettes, ${fcfa(d.depenses)} de dépenses`} />
        <Indicateur libelle="Frais encaissés" valeur={fcfa(d.frais_encaisses)} icone={GraduationCap} ton="success" lien="../frais"
          detail={`sur ${fcfa(d.frais_attendus)} attendus`}
          enfants={(
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-1.5 rounded-full bg-success" style={{ width: `${Math.min(100, d.taux_recouvrement)}%` }} />
            </div>
          )} />
        <Indicateur libelle="Mensualités en retard" valeur={fcfa(d.montant_en_retard)} icone={CalendarClock} ton="danger" lien="../frais?retard=true"
          detail={`${pluriel(d.dossiers_en_retard, 'dossier')} sur ${d.dossiers}`} />
        <Indicateur libelle="Paie en attente" valeur={fcfa(d.paie_en_attente)} icone={Users} ton="warning" lien="../paie-enseignants"
          detail="Salaires et vacations restant à payer" />
      </div>
      {alertes.length > 0 && (
        <ul className="grid gap-2">
          {alertes.map((a) => (
            <li key={a.texte}>
              <Link to={a.lien} className={`group flex items-center gap-3 rounded-xl px-4 py-3 text-sm ring-1 ring-inset transition-colors ${a.ton === 'rouge'
                ? `${classeTon('rouge')} hover:bg-destructive/15`
                : `${classeTon('ambre')} hover:bg-warning/15`}`}>
                <AlertTriangle className="size-4 shrink-0" /><span className="flex-1">{a.texte}</span>
                <ChevronRight className="size-4 opacity-50 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-4 xl:grid-cols-3">
        <section className="carte p-5 xl:col-span-2">
          <h2 className="font-semibold tracking-tight">Trésorerie des 12 derniers mois</h2>
          <p className="mb-4 text-sm text-muted-foreground">Recettes et dépenses du journal, annulations exclues.</p>
          <GraphiqueTresorerie donnees={d.tresorerie} />
        </section>
        <section className="carte p-5">
          <h2 className="font-semibold tracking-tight">Recouvrement des frais</h2>
          <p className="mb-5 text-sm text-muted-foreground">Situation des {d.dossiers} dossiers de l’année.</p>
          <Anneau titre="Recouvrement des frais de scolarité" centre={pourcentage(d.taux_recouvrement)} sousCentre="recouvré" formater={fcfa}
            segments={[
              { libelle: 'Encaissé', valeur: d.frais_encaisses, couleur: 'hsl(var(--success))' },
              { libelle: 'En retard', valeur: d.montant_en_retard, couleur: 'hsl(var(--destructive))' },
              { libelle: 'À venir', valeur: reste, couleur: 'hsl(var(--muted-foreground) / 0.35)' },
            ]} />
        </section>
      </div>
      {d.dossiers_en_retard > 0 && <Retards total={d.dossiers_en_retard} />}
    </div>
  );
}

/** Les cinq premiers dossiers en retard ; chaque ligne ouvre le dossier, « Tout voir » la liste filtrée. */
function Retards({ total }) {
  const liste = useQuery({ queryKey: ['finance', 'frais', { retard: 'true', page: 1 }], queryFn: () => api.listerFrais({ retard: 'true', page: 1 }) });
  const dossiers = (liste.data?.results ?? []).slice(0, 5);
  return (
    <section className="carte overflow-hidden">
      <header className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
        <h2 className="font-semibold tracking-tight">Mensualités en retard</h2>
        <Link to="../frais?retard=true" aria-label={`Voir les ${pluriel(total, 'dossier')} en retard`}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline">Tout voir</Link>
      </header>
      {liste.isPending && <p className="px-5 py-4 text-sm text-muted-foreground">Chargement…</p>}
      {liste.isError && <p role="alert" className="px-5 py-4 text-sm text-destructive">Liste indisponible pour le moment.</p>}
      {dossiers.length > 0 && (
        <ul className="divide-y divide-border/70">
          {dossiers.map((x) => (
            <li key={x.id}>
              <Link to={`../frais/${x.id}`}
                className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none">
                <span className="min-w-0 flex-1"><CellulePersonne nom={x.nom_complet} secondaire={`${x.matricule}, ${classeCourte(x.classe_libelle)}`} /></span>
                <span className={`chiffres shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${classeTon('rouge')}`}>
                  {fcfa(x.montant_en_retard)}
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
