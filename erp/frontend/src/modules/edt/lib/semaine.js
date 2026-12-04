/** Calculs de semaine en heure locale, pour la vue liste des plannings. */

/** Lundi de la semaine qui contient `date`, à minuit. */
export const lundiDe = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));

/** `date` décalée de `n` jours, à minuit. */
export const plusJours = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
