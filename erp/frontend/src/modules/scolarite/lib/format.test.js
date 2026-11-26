import { describe, expect, it } from 'vitest';
import { erreurNote } from './format';

describe('erreurNote', () => {
  it('accepte une cellule vide', () => expect(erreurNote('')).toBeNull());
  it('accepte la virgule décimale', () => expect(erreurNote('12,5')).toBeNull());
  it('accepte les bornes', () => {
    expect(erreurNote('0')).toBeNull();
    expect(erreurNote('20')).toBeNull();
  });
  it.each(['21', '-1', 'abc', '12,5,3'])('refuse « %s »', (v) => expect(erreurNote(v)).toBe('Note entre 0 et 20.'));
});
