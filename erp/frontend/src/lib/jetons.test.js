/**
 * Garde de l'identité visuelle : toute couleur passe par les jetons de index.css.
 * Une palette Tailwind brute (`amber-700`, `red-50`…) ou un hexadécimal dans le code
 * contourne le thème, le mode sombre et les contrôles de contraste.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { TONS, classeTon } from './tons';

const DOSSIERS_SURVEILLES = ['src/app', 'src/components', 'src/modules', 'src/features'];
const PALETTE_BRUTE = /\b(?:bg|text|ring|border|fill|stroke|from|to|divide)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;
const HEXA = /#[0-9a-fA-F]{6}\b/;

/** Fichiers .js / .jsx (hors tests) des dossiers donnés, chemins relatifs à erp/frontend. */
function fichiersSources(dossiers) {
  return dossiers.flatMap((dossier) => fs.readdirSync(path.resolve(process.cwd(), dossier), { recursive: true })
    .map((f) => path.join(dossier, f).replaceAll('\\', '/'))
    .filter((f) => /\.jsx?$/.test(f) && !/\.test\.jsx?$/.test(f)));
}

describe('Couleurs par jetons uniquement', () => {
  it.each(fichiersSources(DOSSIERS_SURVEILLES))('%s', (fichier) => {
    const texte = fs.readFileSync(path.resolve(process.cwd(), fichier), 'utf8');
    expect(texte).not.toMatch(PALETTE_BRUTE);
    expect(texte).not.toMatch(HEXA);
  });

  it.each(fichiersSources(DOSSIERS_SURVEILLES))('%s : pas d’anciens noms uccb-*', (fichier) => {
    expect(fs.readFileSync(path.resolve(process.cwd(), fichier), 'utf8')).not.toMatch(/uccb-(?:green|yellow|red|ink|paper)\b/);
  });
});

describe('Contrôles de formulaire communs', () => {
  it.each(fichiersSources(DOSSIERS_SURVEILLES).filter((f) => !f.endsWith('/ListeDeroulante.jsx')))(
    '%s : listes déroulantes via ListeDeroulante', (fichier) => {
      expect(fs.readFileSync(path.resolve(process.cwd(), fichier), 'utf8')).not.toMatch(/<select\b/);
    },
  );
});

describe('Typographie', () => {
  // Charte : pas de libellés en majuscules espacées (en-têtes de tableau compris), casse de phrase.
  it.each(fichiersSources(DOSSIERS_SURVEILLES).filter((f) => !f.endsWith('/LoginPage.jsx')))(
    '%s : pas de majuscules espacées', (fichier) => {
      expect(fs.readFileSync(path.resolve(process.cwd(), fichier), 'utf8')).not.toMatch(/\buppercase\b[^"'`]*\btracking-(?:wide|wider|widest)\b/);
    },
  );
});

describe('Champs de date', () => {
  // Saisie à la française quelle que soit la langue du navigateur : jamais d'<input type="date"> natif visible.
  it.each(fichiersSources(DOSSIERS_SURVEILLES).filter((f) => !f.endsWith('/saisie-date.jsx') && !f.endsWith('/Formulaire.jsx')))(
    '%s : dates via Input ou SaisieDate', (fichier) => {
      expect(fs.readFileSync(path.resolve(process.cwd(), fichier), 'utf8')).not.toMatch(/<input[^>]*type=["'](?:date|time|month)["']/);
    },
  );
});

describe('Polices', () => {
  it('aucune police chargée depuis Google Fonts', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
  });

  it.each(fichiersSources(DOSSIERS_SURVEILLES))('%s : pas de Fraunces (Inter seule)', (fichier) => {
    expect(fs.readFileSync(path.resolve(process.cwd(), fichier), 'utf8')).not.toContain('Fraunces');
  });
});

describe('classeTon', () => {
  it('ambre : texte sur le jeton --warning', () => expect(classeTon('ambre')).toContain('text-warning'));
  it('ton inconnu : repli sur gris', () => expect(classeTon('inconnu')).toBe(TONS.gris));
});
