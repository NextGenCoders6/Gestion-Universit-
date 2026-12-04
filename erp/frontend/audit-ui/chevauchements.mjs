// Vérifie qu'aucune carte de séance ne se superpose à une autre dans les grilles d'emploi du temps,
// pour chaque profil qui en a une, sur plusieurs semaines.
//
//   node audit-ui/chevauchements.mjs [url-de-base]   (par défaut http://localhost:5173)
//
// Navigateur sans interface et séparé : n'utilise ni ne déconnecte aucune session ouverte ailleurs.
import { chromium } from '@playwright/test';
import { MOT_DE_PASSE } from './profils.js';

const BASE = process.argv[2] ?? 'http://localhost:5173';
const COMPTES = ['enseignant', 'enseignant_fse', 'chef', 'referent', 'edt_responsable', 'edt_utilisateur', 'etudiant', 'admin'];
const PAGES = ['/moi/planning', '/edt/planning'];
const SEMAINES = 12;

async function chevauchements(page) {
  return page.$$eval('.fc-timegrid-event', (els) => {
    const r = els.map((e) => e.getBoundingClientRect());
    let n = 0;
    for (let i = 0; i < r.length; i += 1) {
      for (let j = i + 1; j < r.length; j += 1) {
        const ix = Math.min(r[i].right, r[j].right) - Math.max(r[i].left, r[j].left);
        const iy = Math.min(r[i].bottom, r[j].bottom) - Math.max(r[i].top, r[j].top);
        if (ix > 1 && iy > 1) n += 1;
      }
    }
    return { cartes: r.length, n };
  });
}

const navigateur = await chromium.launch();
const bilan = [];
for (const compte of COMPTES) {
  const contexte = await navigateur.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await contexte.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Identifiant').fill(compte);
  await page.getByLabel('Mot de passe', { exact: true }).fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15_000 }).catch(() => {});
  for (const chemin of PAGES) {
    await page.goto(`${BASE}${chemin}`);
    await page.waitForTimeout(1500);
    const semaine = page.getByRole('radio', { name: 'Semaine' });
    if (await semaine.isVisible().catch(() => false)) await semaine.click();
    if (!(await page.locator('.fc').count())) continue;
    const precedente = page.getByRole('button', { name: /précédente/ });
    let total = 0;
    let pires = 0;
    let cartes = 0;
    for (let k = 0; k < SEMAINES; k += 1) {
      await page.waitForTimeout(700);
      const { cartes: c, n } = await chevauchements(page);
      cartes += c;
      total += n;
      if (n) pires += 1;
      await precedente.first().click();
    }
    bilan.push({ compte, chemin, cartes, chevauchements: total, semaines_touchees: pires });
  }
  await contexte.close();
}
await navigateur.close();
console.table(bilan);
process.exitCode = bilan.some((b) => b.chevauchements) ? 1 : 0;
