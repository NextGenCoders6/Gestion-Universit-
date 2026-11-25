/**
 * Accords et formats de texte partagés par les écrans.
 * Remplace les « dossier(s) » : le mot s'accorde avec le nombre (0 et 1 au singulier, règle française).
 */

const ESPACE_INSECABLE = String.fromCharCode(0xa0);

const nombre = (n, decimales = 0) => Number(n ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: decimales });

/** « 1 dossier », « 24 dossiers » ; `formePlurielle` pour les pluriels irréguliers ou les groupes de mots. */
export function pluriel(n, singulier, formePlurielle = `${singulier}s`) {
  return `${nombre(n)} ${Math.abs(Number(n ?? 0)) >= 2 ? formePlurielle : singulier}`;
}

/** « 26,9 % » : virgule décimale et espace insécable avant le signe, comme partout en fr-FR. */
export function pourcentage(v, decimales = 1) {
  return `${nombre(v, decimales)}${ESPACE_INSECABLE}%`;
}
