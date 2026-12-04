/**
 * @file SeanceCard.jsx
 * @description Rendu d'une séance dans la grille : carte blanche à liseré de couleur du type (CM, TD, TP),
 * horaire, intitulé sur deux lignes au plus, classe en étiquette (nom complet, « L3 Finance »), enseignant,
 * statut s'il n'est pas « Confirmée ».
 */
import { CalendarClock } from '@/components/ui/icons';
import { useNomsFilieres } from '@/hooks/useNomsFilieres';
import { SEANCE_COLORS, STATUT_COLORS } from '../lib/constantes';

const heure = (h) => (h ? String(h).slice(0, 5) : '');

/**
 * @param {{ eventInfo: Object, afficherClasse?: boolean }} props - Payload eventContent de FullCalendar ;
 *   `afficherClasse` à faux quand toute la grille concerne une seule classe (espace étudiant).
 */
export default function SeanceCard({ eventInfo, afficherClasse = true }) {
  const { event } = eventInfo;
  const { type_seance, statut, heure_debut, heure_fin, ec_libelle, enseignant_nom, classe_libelle, classes, is_mutualise } =
    event.extendedProps;

  const typeStyle = SEANCE_COLORS[type_seance] || { bg: 'bg-muted', border: 'border-border', text: 'text-muted-foreground', barre: 'border-l-border' };
  const statutStyle = STATUT_COLORS[statut] || { bg: 'bg-muted', text: 'text-muted-foreground' };
  const isAnnulee = statut === 'Annulée';
  const isReportee = statut === 'Reportée';
  const { nomClasse } = useNomsFilieres();
  // Séance mutualisée regroupée (`classes`) : toutes ses classes ; sinon la classe de la séance.
  const libelleClasses = (classes?.length ? classes : [classe_libelle]).filter(Boolean).map(nomClasse).join(', ');
  const detail = enseignant_nom || 'Enseignant non assigné';

  return (
    // Contenu centré dans la carte (horizontalement et verticalement) : la hauteur, qui suit la durée,
    // n'a plus l'air vide ; le fond teinté du type remplit la carte sur la page blanche.
    <div
      className={`carte-seance flex h-full w-full select-none flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-l-[3px] px-3 py-2 text-center
        ${typeStyle.bg} ${typeStyle.border} ${typeStyle.barre} ${isAnnulee ? 'opacity-60' : ''}`}
    >
      <p className="chiffres flex shrink-0 items-center gap-1.5 text-[11px] font-medium leading-tight text-muted-foreground">
        {type_seance && <span className={`seance-type font-semibold ${typeStyle.text}`}>{type_seance}</span>}
        <span className="whitespace-nowrap">{heure(heure_debut)}<span className="seance-fin"> – {heure(heure_fin)}</span></span>
      </p>
      <p lang="fr" className={`seance-titre line-clamp-2 max-w-full text-sm font-semibold leading-snug text-foreground ${isAnnulee ? 'line-through' : ''}`}>
        {ec_libelle || 'Sans EC'}
      </p>
      {/* Classe : étiquette bien lisible sur toutes les cartes, même étroites. */}
      {afficherClasse && libelleClasses && (
        <p title={libelleClasses}
          className="seance-classe max-w-full shrink-0 truncate rounded-md border border-foreground/10 bg-card/80 px-1.5 py-px text-[11px] font-semibold leading-snug text-foreground">
          {libelleClasses}
        </p>
      )}
      <p className="seance-detail max-w-full truncate text-xs leading-snug text-muted-foreground">{detail}</p>

      {(statut !== 'Confirmée' || is_mutualise) && (
        <div className="seance-badges flex shrink-0 flex-wrap items-center justify-center gap-1 pt-0.5">
          {statut !== 'Confirmée' && (
            <span className={`inline-flex items-center gap-0.5 rounded-sm px-1 py-0.5 text-[10px] font-medium ${statutStyle.bg} ${statutStyle.text}`}>
              {isReportee && <CalendarClock className="size-2.5 shrink-0" aria-hidden="true" />}
              <span>{statut}</span>
            </span>
          )}
          {is_mutualise && (
            <span className="inline-flex items-center rounded-sm border border-border bg-card px-1 py-0.5 text-[10px] font-medium text-foreground">
              Mutualisée
            </span>
          )}
        </div>
      )}
    </div>
  );
}
