import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REGISTRE } from '@/app/modules';
import { hslVersRgb, ratioContraste, teinte, variablesRacine } from './contraste';

const BLANC = '0 0% 100%';
const VARIABLES = variablesRacine(
  // Lu sur disque : en test, Vite ne fournit pas le texte brut d'un .css (?raw vide).
  fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8'),
);

describe('ratioContraste', () => {
  it('noir sur blanc : 21', () => expect(ratioContraste('0 0% 0%', BLANC)).toBeCloseTo(21, 1));
  it('même couleur : 1', () => expect(ratioContraste('147 70% 28%', '147 70% 28%')).toBeCloseTo(1, 5));
  it('convertit le HSL', () => expect(hslVersRgb('0 100% 50%')).toEqual([255, 0, 0]));
});

describe('Jetons de couleur (WCAG AA)', () => {
  it.each(['--warning', '--success', '--info', '--destructive', '--primary'])('%s : texte lisible sur blanc et sur sa teinte', (nom) => {
    const couleur = VARIABLES[nom];
    expect(ratioContraste(couleur, BLANC)).toBeGreaterThanOrEqual(4.5);
    expect(ratioContraste(hslVersRgb(couleur), teinte(couleur))).toBeGreaterThanOrEqual(4.5);
  });

  it('--input : contour de champ au moins 3:1 sur blanc', () => {
    expect(ratioContraste(VARIABLES['--input'], BLANC)).toBeGreaterThanOrEqual(3);
  });
});

describe('Couleurs des modules', () => {
  it.each(REGISTRE.map((m) => [m.code, m.couleur]))('%s : blanc lisible dessus', (_code, couleur) => {
    expect(ratioContraste(couleur, BLANC)).toBeGreaterThanOrEqual(4.5);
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
