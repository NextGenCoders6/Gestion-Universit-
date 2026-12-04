import { describe, expect, it } from 'vitest';
import { erreurNote, optionsClasses } from './format';

describe('erreurNote', () => {
  it('accepte une cellule vide', () => expect(erreurNote('')).toBeNull());
  it('accepte la virgule décimale', () => expect(erreurNote('12,5')).toBeNull());
  it('accepte les bornes', () => {
    expect(erreurNote('0')).toBeNull();
    expect(erreurNote('20')).toBeNull();
  });
  it.each(['21', '-1', 'abc', '12,5,3'])('refuse « %s »', (v) => expect(erreurNote(v)).toBe('Note entre 0 et 20.'));
});

describe('optionsClasses', () => {
  it("année en cours d'abord, années archivées à la fin", () => {
    const classes = [
      { id: 3, libelle: 'L1 BCG — 2027-2028', annee_libelle: '2027-2028', archivee: false },
      { id: 4, libelle: 'L1 MIP — 2025-2026', annee_libelle: '2025-2026', archivee: true },
      { id: 2, libelle: 'L2 INFO — 2026-2027', annee_libelle: '2026-2027', archivee: false },
      { id: 1, libelle: 'L1 MIP — 2026-2027', annee_libelle: '2026-2027', archivee: false },
    ];
    const options = optionsClasses(classes, '2026-2027');
    expect(options.map((o) => o.libelle)).toEqual(['L1 MIP', 'L2 INFO', 'L1 BCG', 'L1 MIP']);
    expect(options.map((o) => o.groupe)).toEqual([
      'Année 2026-2027 (en cours)', 'Année 2026-2027 (en cours)', 'Année 2027-2028', 'Année 2025-2026 (archivée)',
    ]);
  });
});
