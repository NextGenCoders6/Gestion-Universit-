/** Constantes des séances (reprises de l'EDT). */
export const TYPE_SEANCE = Object.freeze({
  CM: 'CM',
  TD: 'TD',
  TP: 'TP',
});

export const STATUT_SEANCE = Object.freeze({
  BROUILLON: 'brouillon',
  CONFIRMEE: 'Confirmée',
  ANNULEE: 'Annulée',
  REPORTEE: 'Reportée',
});

export const STATUT_LABELS = Object.freeze({
  [STATUT_SEANCE.BROUILLON]: 'Brouillon',
  [STATUT_SEANCE.CONFIRMEE]: 'Confirmée',
  [STATUT_SEANCE.ANNULEE]: 'Annulée',
  [STATUT_SEANCE.REPORTEE]: 'Reportée',
});

// Tons de Pastille (lib/tons.js) des listes : type de séance et statut.
export const TON_TYPE_SEANCE = Object.freeze({ [TYPE_SEANCE.CM]: 'bleu', [TYPE_SEANCE.TD]: 'vert', [TYPE_SEANCE.TP]: 'violet' });
export const TON_STATUT_SEANCE = Object.freeze({
  [STATUT_SEANCE.BROUILLON]: 'gris',
  [STATUT_SEANCE.CONFIRMEE]: 'vert',
  [STATUT_SEANCE.ANNULEE]: 'rouge',
  [STATUT_SEANCE.REPORTEE]: 'ambre',
});

// Couleurs des séances sur les jetons (mêmes tons que les pastilles, voir lib/tons.js).
export const SEANCE_COLORS = Object.freeze({
  [TYPE_SEANCE.CM]: {
    bg: 'bg-info/10 dark:bg-info/15',
    text: 'text-info',
    border: 'border-info/30',
    barre: 'border-l-info',
  },
  [TYPE_SEANCE.TD]: {
    bg: 'bg-success/10 dark:bg-success/15',
    text: 'text-success',
    border: 'border-success/30',
    barre: 'border-l-success',
  },
  [TYPE_SEANCE.TP]: {
    bg: 'bg-pastille-violet/10 dark:bg-pastille-violet/15',
    text: 'text-pastille-violet',
    border: 'border-pastille-violet/30',
    barre: 'border-l-pastille-violet',
  },
});

export const STATUT_COLORS = Object.freeze({
  [STATUT_SEANCE.BROUILLON]: {
    bg: 'bg-muted',
    text: 'text-muted-foreground',
    border: 'border-border',
  },
  [STATUT_SEANCE.CONFIRMEE]: {
    bg: 'bg-success/10 dark:bg-success/15',
    text: 'text-success',
    border: 'border-success/30',
  },
  [STATUT_SEANCE.ANNULEE]: {
    bg: 'bg-destructive/10 dark:bg-destructive/15',
    text: 'text-destructive',
    border: 'border-destructive/30',
  },
  [STATUT_SEANCE.REPORTEE]: {
    bg: 'bg-warning/10 dark:bg-warning/15',
    text: 'text-warning',
    border: 'border-warning/30',
  },
  actif: {
    bg: 'bg-success/10 dark:bg-success/15',
    text: 'text-success',
    border: 'border-success/30 rounded-full',
  },
  suspendu: {
    bg: 'bg-destructive/10 dark:bg-destructive/20',
    text: 'text-destructive dark:text-destructive',
    border: 'border-destructive/20 rounded-full',
  }
});
