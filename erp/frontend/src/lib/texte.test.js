import { describe, expect, it } from 'vitest';
import { pluriel, pourcentage } from './texte';

// fr-FR sépare les milliers par une espace fine insécable : on la normalise pour comparer.
const espaces = (s) => s.replace(/\s/g, ' ');

describe('pluriel', () => {
  it('garde le singulier pour 0 et 1', () => {
    expect(pluriel(0, 'dossier')).toBe('0 dossier');
    expect(pluriel(1, 'dossier')).toBe('1 dossier');
  });

  it('ajoute un s à partir de 2', () => {
    expect(pluriel(24, 'dossier')).toBe('24 dossiers');
  });

  it('prend la forme plurielle donnée', () => {
    expect(pluriel(2, 'trop-perçu', 'trop-perçus')).toBe('2 trop-perçus');
    expect(pluriel(3, 'résultat calculé', 'résultats calculés')).toBe('3 résultats calculés');
  });

  it('formate le nombre en français', () => {
    expect(espaces(pluriel(1500, 'étudiant'))).toBe('1 500 étudiants');
  });
});

describe('pourcentage', () => {
  it('écrit la virgule décimale et une espace avant %', () => {
    expect(espaces(pourcentage(26.9))).toBe('26,9 %');
  });

  it("n'écrit pas de décimale inutile", () => {
    expect(espaces(pourcentage(100))).toBe('100 %');
  });

  it('arrondit au nombre de décimales demandé', () => {
    expect(espaces(pourcentage(33.333))).toBe('33,3 %');
    expect(espaces(pourcentage(33.333, 0))).toBe('33 %');
  });
});
