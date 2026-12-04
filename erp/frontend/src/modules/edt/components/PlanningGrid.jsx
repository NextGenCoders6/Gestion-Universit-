/**
 * @file PlanningGrid.jsx
 * @description Grille FullCalendar — skeleton, erreur, calendrier thématisé
 * avec barre de navigation 100% custom (shadcn).
 */
import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { AlertCircle, ChevronLeft, ChevronRight, CalendarDays, Clock, Plus } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { useEcranEtroit } from '@/hooks/useMediaQuery';
import SeanceCard from './SeanceCard';
import { calerSurHeures, vuePlanning } from '../lib/planning';

// Options stables (hors du composant) : FullCalendar ne se re-rend pas à chaque rendu
// de la grille. Sinon son adaptateur React appelle flushSync pendant notre rendu
// (« flushSync was called from inside a lifecycle method »).
const PLUGINS = [timeGridPlugin, interactionPlugin];
const FORMAT_HEURE = { hour: '2-digit', minute: '2-digit', hour12: false };
// Grisé de la pause de midi calé sur la ligne 13 h – 14 h, comme les cartes (calées sur les heures pleines).
const HEURES_OUVREES = [
  { daysOfWeek: [1, 2, 3, 4, 5, 6], startTime: '09:00', endTime: '13:00' },
  { daysOfWeek: [1, 2, 3, 4, 5, 6], startTime: '14:00', endTime: '17:00' },
];
// Semaine du lundi au samedi (le samedi est un jour de cours) ; seul le dimanche est masqué.
const DIMANCHE = [0];
const rendreSeance = (eventInfo) => <SeanceCard eventInfo={eventInfo} />;
const rendreSeanceSansClasse = (eventInfo) => <SeanceCard eventInfo={eventInfo} afficherClasse={false} />;
const FMT_JOUR = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });

/** Lien des séances en surnombre sur un créneau : « +2 séances ». */
const rendrePlus = ({ num }) => (
  <span className="flex h-full items-center justify-center px-1 text-xs font-medium">+{num}<span className="sr-only"> séance{num > 1 ? 's' : ''}</span></span>
);

/** En-tête de colonne : jour abrégé au-dessus du quantième, aujourd'hui dans une pastille verte. */
const rendreEnTeteJour = ({ date, isToday }) => (
  <span className="flex flex-col items-center gap-1 py-1">
    <span className="text-xs font-medium capitalize text-muted-foreground">{FMT_JOUR.format(date).replace('.', '')}</span>
    <span className={`chiffres flex size-8 items-center justify-center rounded-full text-base font-semibold ${isToday ? 'bg-primary text-primary-foreground' : 'text-foreground'}`}>
      {date.getDate()}
    </span>
  </span>
);

/**
 * @param {{ events: Array, isLoading: boolean, isError: boolean, onEventClick: Function,
 *   onDateClick: Function, onEventDrop?: Function, onRangeChange?: Function, ajoutRapide?: boolean }} props
 * `ajoutRapide` : un petit « + » apparaît sur le créneau libre survolé ; le toucher appelle `onDateClick`.
 * Les événements déplaçables portent `startEditable` ; `onEventDrop(info)` reçoit
 * l'objet FullCalendar (avec `revert()`), `onRangeChange({start, end})` la semaine affichée.
 */
export default function PlanningGrid({
  events = [],
  isLoading,
  isError,
  onEventClick,
  onDateClick,
  onEventDrop,
  onRangeChange,
  afficherClasse = true,
  ajoutRapide = false,
}) {
  const calendarRef = useRef(null);
  const [currentViewRange, setCurrentViewRange] = useState({ start: null, end: null });
  const [viewTitle, setViewTitle] = useState('');
  const ecranEtroit = useEcranEtroit();
  const vue = ecranEtroit ? 'timeGridDay' : 'timeGridWeek';
  const unite = ecranEtroit ? 'Jour' : 'Semaine';

  const getCalendarApi = () => calendarRef.current?.getApi();

  // Rappels du parent (souvent des fonctions recréées à chaque rendu) lus dans une ref :
  // FullCalendar reçoit des fonctions stables et ne se re-rend pas pour rien.
  const rappels = useRef({});
  useEffect(() => { rappels.current = { onEventClick, onDateClick, onEventDrop }; });
  const surClicSeance = useCallback((info) => rappels.current.onEventClick?.(info), []);
  const surClicCreneau = useCallback((info) => rappels.current.onDateClick?.(info), []);
  const surDepot = useCallback((info) => rappels.current.onEventDrop?.(info), []);

  // « + » du créneau libre sous le pointeur : sa case (colonne du jour × ligne de l'heure), relative au cadre.
  const cadreRef = useRef(null);
  const [survol, setSurvol] = useState(null);
  const suivrePointeur = (e) => {
    if (!ajoutRapide || !cadreRef.current) return;
    const sous = document.elementsFromPoint(e.clientX, e.clientY);
    const col = sous.find((n) => n.matches?.('td.fc-timegrid-col[data-date]'));
    const ligne = sous.find((n) => n.matches?.('td.fc-timegrid-slot-lane[data-time]'));
    const surSeance = sous.some((n) => n.closest?.('.fc-timegrid-event'));
    if (!col || !ligne || surSeance) { if (survol) setSurvol(null); return; }
    const date = col.dataset.date;
    const heure = ligne.dataset.time;
    if (survol?.date === date && survol?.heure === heure) return;
    const base = cadreRef.current.getBoundingClientRect();
    const c = col.getBoundingClientRect();
    const l = ligne.getBoundingClientRect();
    setSurvol({ date, heure, left: c.left - base.left, top: l.top - base.top, width: c.width, height: l.height });
  };
  const ajouterIci = () => {
    if (!survol) return;
    const [a, m, j] = survol.date.split('-').map(Number);
    const [h, min] = survol.heure.split(':').map(Number);
    rappels.current.onDateClick?.({ date: new Date(a, m - 1, j, h, min) });
    setSurvol(null);
  };
  const libelleAjout = survol && `Ajouter une séance le ${new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date(`${survol.date}T00:00:00`))} à ${survol.heure.slice(0, 5)}`;

  const handlePrev = () => { getCalendarApi()?.prev(); };
  const handleNext = () => { getCalendarApi()?.next(); };
  const handleToday = () => { getCalendarApi()?.today(); };

  // Passage d'un écran large à étroit (rotation, fenêtre redimensionnée) : on change de vue.
  useEffect(() => {
    const api = getCalendarApi();
    if (api && api.view.type !== vue) api.changeView(vue);
  }, [vue]);

  // FullCalendar appelle datesSet pendant son propre rendu : mettre à jour l'état React tout de
  // suite déclenche l'avertissement « flushSync was called from inside a lifecycle method ».
  // On reporte donc la mise à jour après le rendu en cours.
  const majPeriode = useCallback((arg) => {
    setCurrentViewRange(prev => {
      if (prev.start?.getTime() === arg.start.getTime() && prev.end?.getTime() === arg.end.getTime()) {
        return prev;
      }
      return { start: arg.start, end: arg.end };
    });
    onRangeChange?.({ start: arg.start, end: arg.end });

    // Vue jour : « mardi 25 novembre ».
    if (arg.view.type === 'timeGridDay') {
      const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(arg.start);
      setViewTitle(jour.charAt(0).toUpperCase() + jour.slice(1));
      return;
    }

    // Compute "3 – 8 Août 2026" style title using Intl
    const fmtDay = new Intl.DateTimeFormat('fr-FR', { day: 'numeric' });
    const fmtFull = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const start = arg.start;
    // end is exclusive, so subtract 1 day for display
    const end = new Date(arg.end.getTime() - 24 * 60 * 60 * 1000);
    const sameMonth = start.getMonth() === end.getMonth();
    const title = sameMonth
      ? `${fmtDay.format(start)} – ${fmtFull.format(end)}`
      : `${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(start)} – ${fmtFull.format(end)}`;
    setViewTitle(title.charAt(0).toUpperCase() + title.slice(1));
  }, [onRangeChange]);
  const handleDatesSet = useCallback((arg) => {
    queueMicrotask(() => majPeriode(arg));
  }, [majPeriode]);

  // Séances de la période affichée.
  // Cartes calées sur les lignes d'heure (heures réelles écrites sur la carte) ; les totaux restent exacts.
  const evenementsAffiches = useMemo(() => events.map(calerSurHeures), [events]);

  const seancesPeriode = useMemo(() => {
    if (!currentViewRange.start || !currentViewRange.end) return [];
    return events.filter((e) => {
      const start = new Date(e.start);
      return start >= currentViewRange.start && start < currentViewRange.end;
    });
  }, [events, currentViewRange]);
  const periodeVide = Boolean(currentViewRange.start) && seancesPeriode.length === 0;

  // Heures de cours de la période affichée.
  const totalHours = useMemo(() => {
    const totalMs = seancesPeriode
      .reduce((somme, e) => somme + (new Date(e.end) - new Date(e.start)), 0);
    const hours = totalMs / (1000 * 60 * 60);
    return hours % 1 === 0 ? hours : parseFloat(hours.toFixed(1));
  }, [seancesPeriode]);

  if (isLoading) {
    return (
      <div className="w-full h-96 bg-muted/40 animate-pulse rounded-lg border border-border/60 flex items-center justify-center"
        role="status" aria-label="Chargement du planning">
        <span className="text-sm text-muted-foreground font-medium">
          Chargement de l’emploi du temps…
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="w-full h-96 flex flex-col items-center justify-center gap-3 border border-destructive/20 bg-destructive/5 rounded-lg p-6 text-center">
        <AlertCircle className="w-10 h-10 text-destructive" aria-hidden="true" />
        <p className="font-semibold text-lg text-foreground">Impossible de charger le planning</p>
        <p className="text-sm text-muted-foreground max-w-sm">
          Une erreur est survenue. Veuillez rafraîchir la page ou réessayer plus tard.
        </p>
      </div>
    );
  }

  return (
    <div className="fc-theme-custom w-full flex flex-col gap-3">

      {/* ── Barre de navigation custom ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">

        {/* Navigation gauche */}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={handlePrev} aria-label={`${unite} précédent${unite === 'Semaine' ? 'e' : ''}`} className="h-9 w-9">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={handleToday} className="h-9 px-4 text-sm font-medium gap-2">
            <CalendarDays className="h-4 w-4" />
            Aujourd’hui
          </Button>
          <Button variant="outline" size="icon" onClick={handleNext} aria-label={`${unite} suivant${unite === 'Semaine' ? 'e' : ''}`} className="h-9 w-9">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Titre de la semaine (centre) */}
        <h2 className="text-base font-semibold text-foreground tracking-tight capitalize order-first w-full sm:order-none sm:w-auto sm:flex-1 text-center">
          {viewTitle}
        </h2>

        {/* Badge Total heures */}
        <div className="flex items-center gap-1.5 bg-accent text-accent-foreground border border-primary/20 px-3 py-1.5 rounded-lg text-sm font-semibold chiffres">
          <Clock className="h-4 w-4 shrink-0" />
          <span>{totalHours}&nbsp;h de cours</span>
        </div>
      </div>

      {periodeVide && (
        <p role="status" className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3 text-center text-sm text-muted-foreground">
          Aucune séance sur cette période.
        </p>
      )}

      {/* ── FullCalendar (sans sa propre toolbar) ── */}
      <style>{`
        .fc-theme-custom { --fc-border-color: hsl(var(--border)); --fc-today-bg-color: hsl(var(--primary) / 0.04); --fc-page-bg-color: transparent; }
        /* Fond opaque sous les cartes de séance (teinte translucide) : sinon le bleu par défaut de FullCalendar transparaît. */
        .fc-theme-custom { --fc-event-bg-color: hsl(var(--card)); --fc-event-border-color: transparent; }
        .fc-theme-custom .fc-col-header-cell-cushion { padding: 6px 4px; }
        .fc-theme-custom .fc-timegrid-slot-label-cushion { color: hsl(var(--muted-foreground)); font-size: 0.75rem; padding-right: 8px; }
        /* Une ligne par heure, de 64 px (2 h = 128 px).
           « .fc » en plus : passe devant la règle de FullCalendar (.fc .fc-timegrid-slot { height: 1.5em }) ;
           line-height fixé, sinon la ligne de texte impose sa propre hauteur. */
        .fc-theme-custom .fc .fc-timegrid-slot { height: 4rem; line-height: 1rem; }
        /* Chaque heure est écrite SUR son trait, qui traverse toute la semaine : une carte 9 h – 11 h va du
           trait « 09:00 » au trait « 11:00 ». La première heure, au bord haut, reste juste sous le trait. */
        .fc-theme-custom .fc .fc-timegrid-slot-label { vertical-align: top; border-top-color: transparent; }
        .fc-theme-custom .fc .fc-timegrid-slot-label-cushion { position: relative; top: -0.5rem; padding: 0 8px 0 4px; background: hsl(var(--card)); }
        .fc-theme-custom .fc .fc-timegrid-slots tr:first-child .fc-timegrid-slot-label-cushion { top: 0; }
        /* Cartes de séance détachées des bords de colonne, sans l'ombre par défaut de FullCalendar. */
        .fc-theme-custom .fc-timegrid-col-events { margin: 0 6px; }
        /* Fond opaque arrondi comme la carte : la teinte translucide du type ne laisse pas voir les zones grisées. */
        .fc-theme-custom .fc-timegrid-event, .fc-theme-custom .fc-timegrid-event-harness-inset .fc-timegrid-event { box-shadow: none; background: hsl(var(--card)); border-radius: 0.5rem; }
        .fc-theme-custom .fc-timegrid-event .fc-event-main { padding: 1px 0; }
        .fc-theme-custom .fc-timegrid-now-indicator-line { border-color: hsl(var(--destructive)); }
        .fc-theme-custom .fc-timegrid-now-indicator-arrow { border-left-color: hsl(var(--destructive)); }
        .fc-theme-custom .fc-scrollgrid { border-radius: 0.5rem; overflow: hidden; }
        /* Creneaux hors cours (pause & hors horaires) */
        .fc-theme-custom .fc-non-business { background-color: hsl(var(--muted) / 0.3); }
        /* Séances simultanées : côte à côte, séparées d'un petit espace. */
        .fc-theme-custom .fc-timegrid-event-harness + .fc-timegrid-event-harness > .fc-timegrid-event { margin-left: 4px; }
        /* Carte étroite (deux séances au même créneau, vue jour sur mobile) : l'essentiel seulement. */
        .fc-theme-custom .carte-seance { container-type: inline-size; }
        @container (max-width: 120px) {
          .carte-seance { padding-left: 6px; padding-right: 6px; }
          .carte-seance .seance-fin, .carte-seance .seance-detail, .carte-seance .seance-badges { display: none; }
          .carte-seance .seance-titre { font-size: 0.75rem; -webkit-line-clamp: 3; hyphens: auto; overflow-wrap: normal; }
          .carte-seance .seance-classe { padding-left: 4px; padding-right: 4px; font-size: 10px; }
        }
        /* Au-delà de trois séances au même créneau : lien « +N » vers la liste du créneau. */
        .fc-theme-custom .fc-timegrid-more-link { background: hsl(var(--muted)); color: hsl(var(--foreground)); border-radius: 0.5rem; box-shadow: none; }
        .fc-theme-custom .fc-more-popover { border-radius: 0.75rem; overflow: hidden; }
        .fc-theme-custom .fc-more-popover .fc-popover-body { min-width: 220px; }
      `}</style>

      <div ref={cadreRef} className="relative" onMouseMove={suivrePointeur} onMouseLeave={() => setSurvol(null)}>
      <FullCalendar
        ref={calendarRef}
        plugins={PLUGINS}
        initialView={vuePlanning(typeof window === 'undefined' ? 1024 : window.innerWidth)}
        locale="fr"
        headerToolbar={false}
        slotMinTime="09:00:00"
        slotMaxTime="17:00:00"
        slotDuration="01:00:00"
        slotLabelInterval="01:00:00"
        slotLabelFormat={FORMAT_HEURE}
        allDaySlot={false}
        slotEventOverlap={false}
        eventMaxStack={3}
        moreLinkContent={rendrePlus}
        weekends={true}
        hiddenDays={DIMANCHE}
        dayHeaderContent={rendreEnTeteJour}
        nowIndicator={true}
        height="auto"
        businessHours={HEURES_OUVREES}
        events={evenementsAffiches}
        eventContent={afficherClasse ? rendreSeance : rendreSeanceSansClasse}
        eventClick={surClicSeance}
        dateClick={surClicCreneau}
        editable={Boolean(onEventDrop)}
        eventDrop={onEventDrop ? surDepot : undefined}
        eventDurationEditable={false}
        snapDuration="00:15:00"
        datesSet={handleDatesSet}
      />
      {ajoutRapide && survol && (
        <div aria-hidden={false} className="pointer-events-none absolute z-10 flex items-center justify-center rounded-md border border-dashed border-primary/40 bg-primary/5"
          style={{ left: survol.left + 2, top: survol.top + 2, width: survol.width - 4, height: survol.height - 4 }}>
          <button type="button" onClick={ajouterIci} aria-label={libelleAjout} title={libelleAjout}
            className="pointer-events-auto flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
      </div>
    </div>
  );
}