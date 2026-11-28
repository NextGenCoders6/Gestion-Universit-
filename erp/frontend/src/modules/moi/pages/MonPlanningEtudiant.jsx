/** Planning de l'étudiant : vue liste par jour (par défaut, lisible sur mobile) ou grille de la semaine. */
import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, User } from '@/components/ui/icons';
import EtatRequete from '@/components/shared/EtatRequete';
import PageHeader from '@/components/shared/PageHeader';
import Pastille from '@/components/shared/Pastille';
import PlanningGrid from '@/modules/edt/components/PlanningGrid';
import SeanceDetailsDialog from '@/modules/edt/components/SeanceDetailsDialog';
import { enIso, evenementsDepuisSeances } from '@/modules/edt/lib/planning';
import { cn } from '@/lib/utils';
import { heuresSeances } from '../accueil/calculs';
import * as api from '../api';

const TON_TYPE = { CM: 'vert', TD: 'ambre', TP: 'bleu' };
const LIBELLE_TYPE = { CM: 'cours magistral', TD: 'travaux dirigés', TP: 'travaux pratiques' };
const LISERE = { vert: 'border-l-primary bg-primary/5', ambre: 'border-l-warning bg-warning/5', bleu: 'border-l-info bg-info/5', gris: 'border-l-border bg-muted/40' };

const lundiDe = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
const plusJours = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
const jourCourt = (date) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date);
const libelleSemaine = (lundi) => {
  const samedi = plusJours(lundi, 5);
  const fmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return `${lundi.getDate()} – ${fmt.format(samedi)}`;
};
const duree = (s) => {
  const [hd, md] = s.creneau_effectif.debut.split(':').map(Number);
  const [hf, mf] = s.creneau_effectif.fin.split(':').map(Number);
  const min = hf * 60 + mf - (hd * 60 + md);
  return min % 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min / 60} h`;
};

function Seance({ s, onOuvrir }) {
  const ton = TON_TYPE[s.type_seance] ?? 'gris';
  return (
    <button
      type="button"
      onClick={() => onOuvrir(s)}
      className={cn('flex w-full items-center gap-4 rounded-xl border-l-4 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', LISERE[ton])}
    >
      <span className="chiffres w-14 shrink-0">
        <span className="block text-[15px] font-semibold text-foreground">{s.creneau_effectif.debut.slice(0, 5)}</span>
        <span className="block text-xs text-muted-foreground">{s.creneau_effectif.fin.slice(0, 5)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          {s.type_seance && <Pastille ton={ton} point={false}>{s.type_seance}</Pastille>}
          <span className="truncate text-[15px] font-semibold text-foreground">{s.ec_libelle ?? s.ec_code}</span>
        </span>
        {s.enseignant_nom && (
          <span className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <User className="size-4" aria-hidden="true" /> {s.enseignant_nom}
          </span>
        )}
      </span>
      <span className="hidden text-sm font-semibold text-muted-foreground sm:block">{duree(s)}</span>
    </button>
  );
}

function VueListe({ onOuvrir }) {
  const [lundi, setLundi] = useState(() => lundiDe(new Date()));
  const params = { date_debut: enIso(lundi), date_fin: enIso(plusJours(lundi, 6)) };
  const seances = useQuery({ queryKey: ['moi', 'planning-etudiant', params], queryFn: () => api.monPlanningEtudiant(params) });
  const aujourdhui = enIso(new Date());
  const cetteSemaine = enIso(lundi) === enIso(lundiDe(new Date()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Semaine précédente" onClick={() => setLundi(plusJours(lundi, -7))}><ChevronLeft /></Button>
        <Button variant="outline" onClick={() => setLundi(lundiDe(new Date()))} disabled={cetteSemaine}><CalendarDays /> Cette semaine</Button>
        <Button variant="outline" size="icon" aria-label="Semaine suivante" onClick={() => setLundi(plusJours(lundi, 7))}><ChevronRight /></Button>
        <h2 className="ml-1 text-base font-semibold text-foreground">{libelleSemaine(lundi)}</h2>
        {seances.data && (
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary">
            <Clock className="size-4" aria-hidden="true" />
            {String(heuresSeances(seances.data)).replace('.', ',')} h · {seances.data.length} séance{seances.data.length > 1 ? 's' : ''}
          </span>
        )}
      </div>
      <EtatRequete requete={seances} lignes={4}>
        {(liste) => {
          const types = [...new Set(liste.map((s) => s.type_seance).filter((t) => TON_TYPE[t]))];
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
              {types.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label="Légende">
                  {types.map((t) => <li key={t}><Pastille ton={TON_TYPE[t]} point={false}>{t} · {LIBELLE_TYPE[t]}</Pastille></li>)}
                </ul>
              )}
              <ol className="carte divide-y divide-border overflow-hidden">
                {jours.map((j) => {
                  const auj = j.iso === aujourdhui;
                  return (
                    <li key={j.iso} className="flex gap-4 px-4 py-4 sm:gap-6 sm:px-6" aria-current={auj ? 'date' : undefined}>
                      <div className={cn('flex w-14 shrink-0 flex-col items-center self-start rounded-xl py-1.5', auj && 'bg-primary text-primary-foreground')}>
                        <span className={cn('text-xs font-semibold capitalize', !auj && 'text-muted-foreground')}>{jourCourt(j.date)}</span>
                        <span className="chiffres text-xl font-semibold">{j.date.getDate()}</span>
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        {j.seances.length === 0
                          ? <p className="pt-3 text-sm text-muted-foreground">{auj ? 'Aujourd’hui · aucun cours' : 'Aucun cours'}</p>
                          : j.seances.map((s) => <Seance key={s.id} s={s} onOuvrir={onOuvrir} />)}
                      </div>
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

function VueSemaine({ onOuvrir }) {
  const [semaine, setSemaine] = useState(null);
  const params = semaine ? { date_debut: enIso(semaine.start), date_fin: enIso(new Date(semaine.end.getTime() - 1)) } : null;
  const seances = useQuery({ queryKey: ['moi', 'planning-etudiant', params], queryFn: () => api.monPlanningEtudiant(params),
    enabled: Boolean(params) });
  const evenements = useMemo(() => evenementsDepuisSeances(seances.data ?? []), [seances.data]);
  const changerSemaine = useCallback(({ start, end }) => setSemaine({ start, end }), []);
  return (
    <PlanningGrid events={evenements} isLoading={false} isError={seances.isError} onRangeChange={changerSemaine}
      onEventClick={(info) => onOuvrir(info.event.extendedProps)} />
  );
}

export default function MonPlanningEtudiant() {
  const [vue, setVue] = useState('liste');
  const [details, setDetails] = useState(null);
  // La boîte de détails attend la forme des événements du calendrier (heure_debut / heure_fin effectives).
  const ouvrir = useCallback((s) => setDetails(s.creneau_effectif && !s.heure_debut ? evenementsDepuisSeances([s])[0].extendedProps : s), []);

  return (
    <div className="space-y-4">
      <PageHeader titre="Mon planning" description="Les séances publiées de votre classe.">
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
      </PageHeader>
      {vue === 'liste' ? <VueListe onOuvrir={ouvrir} /> : <VueSemaine onOuvrir={ouvrir} />}
      <SeanceDetailsDialog seance={details} peutGerer={false} onFermer={() => setDetails(null)} onModifier={() => {}} />
    </div>
  );
}
