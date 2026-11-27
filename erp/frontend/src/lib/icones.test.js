/**
 * Garde des icônes : toutes sont des Material Symbols de Google, servies par
 * `components/ui/icons.jsx`. Aucune autre bibliothèque d'icônes dans le code ni
 * dans les dépendances, et chaque tracé est dans la grille Material (viewBox 0 -960 960 960).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const DOSSIERS = ['src'];
const AUTRES_BIBLIOTHEQUES = /from ['"](?:lucide-react|react-icons[^'"]*|@heroicons\/[^'"]+|@radix-ui\/react-icons|@tabler\/icons-react|@mui\/icons-material[^'"]*|react-feather|phosphor-react|@phosphor-icons\/[^'"]+)['"]/;

function fichiersSources(dossiers) {
  return dossiers.flatMap((dossier) => fs.readdirSync(path.resolve(process.cwd(), dossier), { recursive: true })
    .map((f) => path.join(dossier, f).replaceAll('\\', '/'))
    .filter((f) => /\.jsx?$/.test(f)));
}

describe('Icônes Google (Material Symbols) uniquement', () => {
  it.each(fichiersSources(DOSSIERS))('%s', (fichier) => {
    expect(fs.readFileSync(path.resolve(process.cwd(), fichier), 'utf8')).not.toMatch(AUTRES_BIBLIOTHEQUES);
  });

  it('aucune autre bibliothèque d’icônes dans package.json', () => {
    const paquet = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
    const noms = Object.keys({ ...paquet.dependencies, ...paquet.devDependencies });
    expect(noms.filter((n) => /icons?\b|lucide|feather|phosphor/i.test(n))).toEqual([]);
  });

  it('chaque icône est dans la grille Material (viewBox 0 -960 960 960)', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ui/icons.jsx'), 'utf8');
    expect(source).toContain('viewBox="0 -960 960 960"');
    const traces = [...source.matchAll(/creerIcone\('([^']+)', '([^']+)'\)/g)];
    expect(traces.length).toBeGreaterThan(0);
    for (const [, nom, trace] of traces) {
      expect(trace, nom).toMatch(/-\d/);
    }
  });
});
