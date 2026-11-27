/**
 * @file PlanningGrid.jsx
 * @description Grille FullCalendar — skeleton, erreur, calendrier thématisé
 * avec barre de navigation 100% custom (shadcn).
 */
import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { AlertCircle, ChevronLeft, ChevronRight, CalendarDays, Clock } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { useEcranEtroit } from '@/hooks/useMediaQuery';
import SeanceCard from './SeanceCard';
import { vuePlanning } from '../lib/planning';

// Options stables (hors du composant) : FullCalendar ne se re-rend pas à chaque rendu
// de la grille. Sinon son adaptateur React appelle flushSync pendant notre rendu
// (« flushSync was called from inside a lifecycle method »).
const PLUGINS = [timeGridPlugin, interactionPlugin];
const FORMAT_HEURE = { hour: '2-digit', minute: '2-digit', hour12: false };
const HEURES_OUVREES = [
  { daysOfWeek: [1, 2, 3, 4, 5, 6], startTime: '09:00', endTime: '11:00' },
  { daysOfWeek: [1, 2, 3, 4, 5, 6], startTime: '11:15', endTime: '13:15' },
  { daysOfWeek: [1, 2, 3, 4, 5, 6], startTime: '14:15', endTime: '16:15' },
];
const JOURS_MASQUES = [0];
const rendreSeance = (eventInfo) => <SeanceCard eventInfo={eventInfo} />;

/**
 * @param {{ events: Array, isLoading: boolean, isError: boolean, onEventClick: Function,
 *   onDateClick: Function, onEventDrop?: Function, onRangeChange?: Function }} props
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
        .fc-theme-custom .fc-col-header-cell-cushion { color: hsl(var(--foreground)); font-size: 0.8rem; font-weight: 600; text-transform: capitalize; padding: 10px 4px; }
        .fc-theme-custom .fc-timegrid-slot-label-cushion { color: hsl(var(--muted-foreground)); font-size: 0.75rem; }
        .fc-theme-custom .fc-timegrid-now-indicator-line { border-color: hsl(var(--destructive)); }
        .fc-theme-custom .fc-timegrid-now-indicator-arrow { border-left-color: hsl(var(--destructive)); }
        .fc-theme-custom .fc-scrollgrid { border-radius: 0.5rem; overflow: hidden; }
        /* Creneaux hors cours (pause & hors horaires) */
        .fc-theme-custom .fc-non-business { background-color: hsl(var(--muted) / 0.45); }
        /* Slot de pause : on cible la ligne 13h15-14h15 via CSS d'heure */
        .fc-theme-custom .fc-timegrid-slot[data-time="13:15:00"] .fc-timegrid-slot-label { color: hsl(var(--warning)); }
      `}</style>

      <FullCalendar
        ref={calendarRef}
        plugins={PLUGINS}
        initialView={vuePlanning(typeof window === 'undefined' ? 1024 : window.innerWidth)}
        locale="fr"
        headerToolbar={false}
        slotMinTime="09:00:00"
        slotMaxTime="16:30:00"
        slotDuration="00:15:00"
        slotLabelInterval="01:00:00"
        slotLabelFormat={FORMAT_HEURE}
        allDaySlot={false}
        weekends={true}
        hiddenDays={JOURS_MASQUES}
        nowIndicator={true}
        height="auto"
        businessHours={HEURES_OUVREES}
        events={events}
        eventContent={rendreSeance}
        eventClick={surClicSeance}
        dateClick={surClicCreneau}
        editable={Boolean(onEventDrop)}
        eventDrop={onEventDrop ? surDepot : undefined}
        eventDurationEditable={false}
        snapDuration="00:15:00"
        datesSet={handleDatesSet}
      />
    </div>
  );
}