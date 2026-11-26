/**
 * Le logo officiel de l'université ne doit pas changer (décision du 2026-11-26) ;
 * le pictogramme en est un extrait sans le texte, aux tracés et couleurs d'origine.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const lire = (f) => fs.readFileSync(path.resolve(process.cwd(), f), 'utf8');
const LOGO = 'src/assets/marque/logo-uccb.svg';
const PICTOGRAMME = 'src/assets/marque/pictogramme-uccb.svg';

describe('Marque', () => {
  it('logo officiel inchangé à l’octet près', () => {
    const empreinte = crypto.createHash('sha256').update(fs.readFileSync(path.resolve(process.cwd(), LOGO))).digest('hex');
    expect(empreinte).toBe('8f32241b1841a5b31b1dd9b8640ff46fc44f06e76ec62dbdef02478ec7d0ce58');
  });

  it('pictogramme sans les tracés du texte', () => {
    const picto = lire(PICTOGRAMME);
    for (const couleur of ['#3FAC28', '#D2CD39', '#BA1C1D']) expect(picto).not.toContain(couleur);
  });

  it('pictogramme : arcs et personnage identiques au logo', () => {
    const picto = lire(PICTOGRAMME);
    const traces = [...lire(LOGO).matchAll(/<path fill="(#27E305|#FCFC09|#F50505)"[^>]*\sd="([^"]+)"/g)];
    expect(traces).toHaveLength(3);
    for (const [, , d] of traces) expect(picto).toContain(`d="${d}"`);
  });

  it('favicon = pictogramme', () => {
    expect(lire('public/favicon.svg')).toBe(lire(PICTOGRAMME));
  });
});
