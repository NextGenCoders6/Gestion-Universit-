/**
 * Contraste WCAG 2.x entre couleurs écrites en triplets HSL « H S% L% »,
 * le format des variables de index.css et des couleurs de module (modules.js).
 * Sert aux tests qui gardent les jetons au-dessus des seuils AA.
 */

/** « 147 70% 28% » → [r, g, b] entre 0 et 255. */
export function hslVersRgb(hsl) {
  const [h, s, l] = hsl.trim().split(/\s+/).map((v) => parseFloat(v));
  const sat = s / 100;
  const lum = l / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = sat * Math.min(lum, 1 - lum);
  const f = (n) => lum - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}

function luminance([r, g, b]) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Ratio de contraste entre deux couleurs, en triplets HSL ou en [r, g, b]. */
export function ratioContraste(a, b) {
  const la = luminance(Array.isArray(a) ? a : hslVersRgb(a));
  const lb = luminance(Array.isArray(b) ? b : hslVersRgb(b));
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Fond teinté : `part` de la couleur mélangée au blanc (ex. bg-warning/10). */
export function teinte(hsl, part = 0.1) {
  return hslVersRgb(hsl).map((c) => Math.round(c * part + 255 * (1 - part)));
}

/** Variables du premier bloc `selecteur { … }` d'une feuille de style (`:root` par défaut,
 *  `.dark` pour le mode sombre) : { '--warning': '35 92% 32%', … }. */
export function variablesRacine(css, selecteur = ':root') {
  const echappe = selecteur.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const bloc = css.match(new RegExp(`${echappe}\\s*{([^}]*)}`))?.[1] ?? '';
  return Object.fromEntries([...bloc.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, nom, v]) => [nom, v.trim()]));
}
