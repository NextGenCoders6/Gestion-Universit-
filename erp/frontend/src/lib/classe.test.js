import { describe, expect, it } from 'vitest';
import { classeCourte, optionsClasses, optionsLibellesClasses } from './classe';

describe('classeCourte', () => {
  it('retire l’année en fin de libellé', () => expect(classeCourte('L1 MIP — 2026-2027')).toBe('L1 MIP'));
  it('laisse le reste intact', () => expect(classeCourte('L1 MIP')).toBe('L1 MIP'));
});

describe('optionsClasses', () => {
  it('une seule année : noms courts triés par niveau, sans groupe', () => {
    const options = optionsClasses([
      { id: 3, libelle: 'L2 INFO — 2026-2027' }, { id: 1, libelle: 'L1 MIP — 2026-2027' }, { id: 2, libelle: 'L1 BCG — 2026-2027' },
    ]);
    expect(options).toEqual([
      { valeur: '2', libelle: 'L1 BCG', groupe: undefined },
      { valeur: '1', libelle: 'L1 MIP', groupe: undefined },
      { valeur: '3', libelle: 'L2 INFO', groupe: undefined },
    ]);
  });

  it('plusieurs années, même sans annee_libelle : groupées, l’année en cours marquée', () => {
    const options = optionsClasses([
      { id: 9, libelle: 'L1 MIP — 2027-2028' }, { id: 1, libelle: 'L1 MIP — 2026-2027' },
    ], '2026-2027');
    expect(options.map((o) => [o.libelle, o.groupe])).toEqual([
      ['L1 MIP', 'Année 2026-2027 (en cours)'], ['L1 MIP', 'Année 2027-2028'],
    ]);
  });
});

describe('optionsLibellesClasses', () => {
  it('valeur = libellé complet (comparé aux lignes), affichage court, sans doublon', () => {
    expect(optionsLibellesClasses(['L2 INFO — 2026-2027', 'L1 MIP — 2026-2027', 'L2 INFO — 2026-2027', null]))
      .toEqual([
        { valeur: 'L1 MIP — 2026-2027', libelle: 'L1 MIP', groupe: undefined },
        { valeur: 'L2 INFO — 2026-2027', libelle: 'L2 INFO', groupe: undefined },
      ]);
  });
});
