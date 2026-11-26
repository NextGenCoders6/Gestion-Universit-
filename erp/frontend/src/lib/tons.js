/**
 * Tons de statut communs (pastilles, alertes, décisions) : fond teinté, texte et liseré
 * sur les jetons de index.css, donc lisibles en clair comme en sombre et gardés par
 * les tests de contraste. Chaînes littérales : Tailwind doit les lire telles quelles.
 */
export const TONS = {
  vert: 'bg-success/10 text-success ring-success/20 dark:bg-success/15',
  rouge: 'bg-destructive/10 text-destructive ring-destructive/20 dark:bg-destructive/15',
  ambre: 'bg-warning/10 text-warning ring-warning/20 dark:bg-warning/15',
  bleu: 'bg-info/10 text-info ring-info/20 dark:bg-info/15',
  violet: 'bg-pastille-violet/10 text-pastille-violet ring-pastille-violet/20 dark:bg-pastille-violet/15',
  gris: 'bg-muted text-muted-foreground ring-border',
};

/** Classes d'un ton ; un ton inconnu retombe sur `gris`. */
export const classeTon = (ton) => TONS[ton] ?? TONS.gris;
