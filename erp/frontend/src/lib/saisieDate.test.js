import { describe, expect, it } from 'vitest';
import { depuisIso, isoDirecte, masquer, versIso } from './saisieDate';

describe('saisie des dates à la française', () => {
  it('ISO → affichage', () => {
    expect(depuisIso('date', '2026-11-28')).toBe('28/11/2026');
    expect(depuisIso('time', '14:30')).toBe('14:30');
    expect(depuisIso('time', '14:30:00')).toBe('14:30');
    expect(depuisIso('month', '2026-11')).toBe('11/2026');
    expect(depuisIso('date', '')).toBe('');
    expect(depuisIso('date', undefined)).toBe('');
  });

  it('affichage complet et valide → ISO, sinon null', () => {
    expect(versIso('date', '28/11/2026')).toBe('2026-11-28');
    expect(versIso('date', '31/02/2026')).toBeNull();
    expect(versIso('date', '28/11/20')).toBeNull();
    expect(versIso('time', '08:05')).toBe('08:05');
    expect(versIso('time', '24:00')).toBeNull();
    expect(versIso('month', '11/2026')).toBe('2026-11');
    expect(versIso('month', '13/2026')).toBeNull();
  });

  it('masque : séparateurs posés en tapant, pas en effaçant', () => {
    expect(masquer('date', '28', '2')).toBe('28/');
    expect(masquer('date', '28/11', '28/1')).toBe('28/11/');
    expect(masquer('date', '28112026', '')).toBe('28/11/2026');
    expect(masquer('date', '28', '28/')).toBe('28');
    expect(masquer('date', '28/11/20261', '28/11/2026')).toBe('28/11/2026');
    expect(masquer('time', '1430', '')).toBe('14:30');
    expect(masquer('month', '11', '1')).toBe('11/');
    expect(masquer('date', 'ab', '')).toBe('');
  });

  it('valeur ISO collée reconnue telle quelle', () => {
    expect(isoDirecte('date', '2026-11-28')).toBe('2026-11-28');
    expect(isoDirecte('time', '14:30:00')).toBe('14:30');
    expect(isoDirecte('date', '28/11/2026')).toBeNull();
  });
});
