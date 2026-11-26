import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REGISTRE } from '@/app/modules';
import { hslVersRgb, ratioContraste, teinte, variablesRacine } from './contraste';

const BLANC = '0 0% 100%';
// Lu sur disque : en test, Vite ne fournit pas le texte brut d'un .css (?raw vide).
const CSS = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
const VARIABLES = variablesRacine(CSS);
const SOMBRE = variablesRacine(CSS, '.dark');
const CARTE_SOMBRE = '222 18% 10%';

describe('ratioContraste', () => {
  it('noir sur blanc : 21', () => expect(ratioContraste('0 0% 0%', BLANC)).toBeCloseTo(21, 1));
  it('même couleur : 1', () => expect(ratioContraste('147 70% 28%', '147 70% 28%')).toBeCloseTo(1, 5));
  it('convertit le HSL', () => expect(hslVersRgb('0 100% 50%')).toEqual([255, 0, 0]));
});

describe('Jetons de couleur (WCAG AA)', () => {
  it.each(['--warning', '--success', '--info', '--destructive', '--primary', '--uccb-vert', '--uccb-rouge', '--uccb-or-texte', '--pastille-violet'])('%s : texte lisible sur blanc et sur sa teinte', (nom) => {
    const couleur = VARIABLES[nom];
    expect(ratioContraste(couleur, BLANC)).toBeGreaterThanOrEqual(4.5);
    expect(ratioContraste(hslVersRgb(couleur), teinte(couleur))).toBeGreaterThanOrEqual(4.5);
  });

  it('--input : contour de champ au moins 3:1 sur blanc', () => {
    expect(ratioContraste(VARIABLES['--input'], BLANC)).toBeGreaterThanOrEqual(3);
  });
});

describe('Jetons de marque', () => {
  it('--primary reprend --uccb-vert', () => expect(VARIABLES['--primary']).toBe(VARIABLES['--uccb-vert']));
  it('--destructive reprend --uccb-rouge', () => expect(VARIABLES['--destructive']).toBe(VARIABLES['--uccb-rouge']));
  it('--uccb-or se détache de la barre latérale (3:1)', () =>
    expect(ratioContraste(VARIABLES['--uccb-or'], VARIABLES['--sidebar'])).toBeGreaterThanOrEqual(3));
  it.each(['--destructive', '--pastille-violet', '--success', '--warning', '--info'])('%s sombre : lisible sur la carte sombre', (nom) =>
    expect(ratioContraste(SOMBRE[nom], CARTE_SOMBRE)).toBeGreaterThanOrEqual(4.5));
});

describe('Titres de page', () => {
  it('--titre : vert foncé UCCB, très lisible sur le fond clair (7:1)', () => {
    expect(parseFloat(VARIABLES['--titre'])).toBeGreaterThan(140);
    expect(ratioContraste(VARIABLES['--titre'], VARIABLES['--canvas'])).toBeGreaterThanOrEqual(7);
  });
  it('--titre sombre : lisible sur le fond sombre', () => {
    expect(ratioContraste(SOMBRE['--titre'], SOMBRE['--canvas'])).toBeGreaterThanOrEqual(7);
  });
  it('.titre-page utilise le jeton --titre', () => {
    expect(CSS.match(/\.titre-page\s*{([^}]*)}/)?.[1]).toMatch(/text-titre\b/);
  });
});

describe('Bande et bordures', () => {
  it('--uccb-vert-clair se détache de la barre latérale (3:1)', () =>
    expect(ratioContraste(VARIABLES['--uccb-vert-clair'], VARIABLES['--sidebar'])).toBeGreaterThanOrEqual(3));
  it('--border sombre : les cartes se détachent du fond sombre', () =>
    expect(ratioContraste(SOMBRE['--border'], SOMBRE['--card'])).toBeGreaterThanOrEqual(1.6));
});

describe('Palette des graphiques', () => {
  const noms = Array.from({ length: 7 }, (_, i) => `--graphique-${i + 1}`);
  it.each(noms)('%s : 3:1 sur carte claire et sombre', (nom) => {
    expect(ratioContraste(VARIABLES[nom], BLANC)).toBeGreaterThanOrEqual(3);
    expect(ratioContraste(VARIABLES[nom], CARTE_SOMBRE)).toBeGreaterThanOrEqual(3);
  });
  it('commence par le vert UCCB', () => expect(parseFloat(VARIABLES['--graphique-1'])).toBeCloseTo(147.6, 1));
});

describe('Couleurs des modules', () => {
  it.each(REGISTRE.map((m) => [m.code, m.couleur]))('%s : blanc lisible dessus', (_code, couleur) => {
    expect(ratioContraste(couleur, BLANC)).toBeGreaterThanOrEqual(4.5);
  });

  it('même famille : saturation 55–70 %, clarté 30–48 %', () => {
    for (const m of REGISTRE.filter((x) => parseFloat(x.couleur.split(/\s+/)[1]) >= 20)) {
      const [, s, l] = m.couleur.split(/\s+/).map(parseFloat);
      expect(s, m.code).toBeGreaterThanOrEqual(55);
      expect(s, m.code).toBeLessThanOrEqual(70);
      expect(l, m.code).toBeGreaterThanOrEqual(30);
      expect(l, m.code).toBeLessThanOrEqual(48);
    }
  });

  it('teintes assez éloignées pour distinguer les modules', () => {
    const colores = REGISTRE.filter((m) => parseFloat(m.couleur.split(/\s+/)[1]) >= 20);
    for (const a of colores) {
      for (const b of colores) {
        if (a === b) continue;
        const ecart = Math.abs(parseFloat(a.couleur) - parseFloat(b.couleur)) % 360;
        expect(Math.min(ecart, 360 - ecart), `${a.code} / ${b.code}`).toBeGreaterThanOrEqual(20);
      }
    }
  });
});
