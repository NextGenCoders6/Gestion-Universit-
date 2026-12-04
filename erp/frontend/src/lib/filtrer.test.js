import { describe, expect, it } from 'vitest';
import { contient, egal, normaliser, optionsDistinctes } from './filtrer';

describe('filtrage des listes', () => {
  it('ignore casse et accents, mots dans n’importe quel ordre', () => {
    expect(normaliser('  Écolé ')).toBe('ecole');
    expect(contient('ngoma paul', 'Paul', 'NGOMA')).toBe(true);
    expect(contient('etud', ['Étudiant'])).toBe(true);
    expect(contient('', 'x')).toBe(true);
    expect(contient('bus 4', 'Bus 12')).toBe(false);
  });

  it('options distinctes triées, valeurs multiples comprises', () => {
    const lignes = [{ r: ['etudiant', 'employe'] }, { r: 'enseignant' }, { r: 'etudiant' }, { r: null }];
    expect(optionsDistinctes(lignes, (l) => l.r).map((o) => o.valeur)).toEqual(['employe', 'enseignant', 'etudiant']);
    expect(optionsDistinctes([{ n: 10 }, { n: 2 }], (l) => l.n, (v) => `Bus ${v}`))
      .toEqual([{ valeur: '2', libelle: 'Bus 2' }, { valeur: '10', libelle: 'Bus 10' }]);
  });

  it('égalité : filtre vide accepte tout, tableau accepté', () => {
    expect(egal('', 'x')).toBe(true);
    expect(egal('2', 2)).toBe(true);
    expect(egal('b', ['a', 'b'])).toBe(true);
    expect(egal('c', ['a', 'b'])).toBe(false);
  });
});
