/**
 * Agenda d'une semaine en liste : navigation (semaine précédente / suivante / en cours), total d'heures,
 * puis une ligne par jour avec ses séances triées par heure. Lisible sur mobile,
 * là où la grille horaire devient étroite. La semaine affichée est pilotée par le parent (`lundi`).
 */
import { Button } from '@/components/ui/button';
import { CalendarDays, ChevronLeft, ChevronRight, GraduationCap, Plus, User } from '@/components/ui/icons';
import EtatRequete from '@/components/shared/EtatRequete';
import Pastille from '@/components/shared/Pastille';
import { cn } from '@/lib/utils';
import { enIso } from '../lib/planning';
import { lundiDe, plusJours } from '../lib/semaine';
import { useNomsFilieres } from '@/hooks/useNomsFilieres';

const LIBELLE_TYPE = { CM: 'Cours magistral', TD: 'Travaux dirigés', TP: 'Travaux pratiques' };

const jourCourt = (date) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date);
const libelleSemaine = (lundi) => {
  const fmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return `${lundi.getDate()} – ${fmt.format(plusJours(lundi, 5))}`;
};
const minutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const duree = (s) => {
  const min = minutes(s.creneau_effectif.fin) - minutes(s.creneau_effectif.debut);
  return min % 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min / 60} h`;
};
const totalHeures = (seances) => {
  const min = seances.reduce((t, s) => t + minutes(s.creneau_effectif.fin) - minutes(s.creneau_effectif.debut), 0);
  return String(Math.round(min / 30) / 2).replace('.', ',');
};

function Seance({ s, onOuvrir, afficherClasse, afficherEnseignant }) {
  const { nomClasse } = useNomsFilieres();
  const statutVisible = s.statut && s.statut !== 'Confirmée' && s.statut !== 'Publiée';
  return (
    <button
      type="button"
      onClick={() => onOuvrir(s)}
      className="flex w-full items-start gap-4 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="chiffres w-12 shrink-0 pt-px">
        <span className="block text-sm font-semibold text-foreground">{s.creneau_effectif.debut.slice(0, 5)}</span>
        <span className="block text-xs text-muted-foreground">{s.creneau_effectif.fin.slice(0, 5)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-foreground">{s.ec_libelle ?? s.ec_code}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {s.type_seance && <span>{LIBELLE_TYPE[s.type_seance] ?? s.type_seance}</span>}
          {afficherClasse && s.classe_libelle && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 text-[13px] font-semibold text-foreground">
              <GraduationCap className="size-4 text-muted-foreground" aria-hidden="true" /> {nomClasse(s.classe_libelle)}
            </span>
          )}
          {afficherEnseignant && s.enseignant_nom && (
            <span className="inline-flex items-center gap-1.5"><User className="size-4" aria-hidden="true" /> {s.enseignant_nom}</span>
          )}
        </span>
      </span>
      {statutVisible && <Pastille ton="gris">{s.statut}</Pastille>}
      <span className="hidden pt-px text-sm text-muted-foreground sm:block">{duree(s)}</span>
    </button>
  );
}

/**
 * @param {{ requete: import('@tanstack/react-query').UseQueryResult, seances?: Array, lundi: Date,
 *   onChangerLundi: (d: Date) => void, onOuvrir: (s: object) => void,
 *   onAjouter?: (jourIso: string) => void, afficherClasse?: boolean, afficherEnseignant?: boolean }} props
 *   `onAjouter` : un « + » sur chaque jour ouvre la création d'une séance ce jour-là.
 *   `seances` : séances déjà filtrées côté client ; à défaut, celles de la requête.
 */
export default function AgendaSemaine({ requete, seances, lundi, onChangerLundi, onOuvrir, onAjouter, afficherClasse = true, afficherEnseignant = true }) {
  const aujourdhui = enIso(new Date());
  const cetteSemaine = enIso(lundi) === enIso(lundiDe(new Date()));
  const liste = seances ?? requete.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Semaine précédente" onClick={() => onChangerLundi(plusJours(lundi, -7))}><ChevronLeft /></Button>
        <Button variant="outline" onClick={() => onChangerLundi(lundiDe(new Date()))} disabled={cetteSemaine}><CalendarDays /> Cette semaine</Button>
        <Button variant="outline" size="icon" aria-label="Semaine suivante" onClick={() => onChangerLundi(plusJours(lundi, 7))}><ChevronRight /></Button>
        <h2 className="ml-1 text-base font-semibold text-foreground">{libelleSemaine(lundi)}</h2>
        {requete.data && (
          <p className="ml-auto text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{liste.length} séance{liste.length > 1 ? 's' : ''}</span>, {totalHeures(liste)} h de cours
          </p>
        )}
      </div>
      <EtatRequete requete={requete} lignes={4}>
        {() => {
          const jours = Array.from({ length: 7 }, (_, i) => plusJours(lundi, i))
            .map((d) => ({
              date: d,
              iso: enIso(d),
              seances: liste.filter((s) => s.creneau_effectif.jour === enIso(d))
                .sort((a, b) => a.creneau_effectif.debut.localeCompare(b.creneau_effectif.debut)),
            }))
            .filter((j, i) => i < 6 || j.seances.length > 0);
          return (
            <>
              <ol className="carte divide-y divide-border overflow-hidden">
                {jours.map((j) => {
                  const auj = j.iso === aujourdhui;
                  return (
                    <li key={j.iso} className="flex gap-4 px-4 py-4 sm:gap-6 sm:px-6" aria-current={auj ? 'date' : undefined}>
                      <div className={cn('flex w-14 shrink-0 flex-col items-center self-start rounded-xl py-1.5', auj && 'bg-primary text-primary-foreground')}>
                        <span className={cn('text-xs font-semibold capitalize', !auj && 'text-muted-foreground')}>{jourCourt(j.date)}</span>
                        <span className="chiffres text-xl font-semibold">{j.date.getDate()}</span>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        {j.seances.length === 0
                          ? <p className="pt-3 text-sm text-muted-foreground">{auj ? 'Aucun cours aujourd’hui' : 'Aucun cours'}</p>
                          : j.seances.map((s) => (
                            <Seance key={s.id} s={s} onOuvrir={onOuvrir} afficherClasse={afficherClasse} afficherEnseignant={afficherEnseignant} />
                          ))}
                      </div>
                      {onAjouter && (
                        <button type="button" onClick={() => onAjouter(j.iso)}
                          aria-label={`Ajouter une séance le ${new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(j.date)}`}
                          className="mt-1 flex size-8 shrink-0 items-center justify-center self-start rounded-lg border border-dashed border-border text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <Plus className="size-4" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          );
        }}
      </EtatRequete>
    </div>
  );
}
