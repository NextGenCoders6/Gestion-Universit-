// Capture chaque écran accessible au compte admin, sur le serveur de dev déjà lancé.
//
//   node audit-ui/captures-admin.mjs <dossier-de-sortie> [url-de-base] [compte]
//
// Navigateur sans interface et séparé : n'utilise ni ne déconnecte aucune session ouverte ailleurs.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { MOT_DE_PASSE } from './profils.js';

const [sortie, base = 'http://localhost:5173', compte = 'admin'] = process.argv.slice(2);
mkdirSync(sortie, { recursive: true });

const ROUTES = [
  '/', '/scolarite/etudiants', '/scolarite/saisie', '/scolarite/deliberation', '/scolarite/promotion', '/scolarite/vacations',
  '/edt/planning', '/edt/seances', '/edt/enseignements', '/edt/referents',
  '/rh/tableau-de-bord', '/rh/enseignants', '/rh/personnel', '/rh/contrats', '/rh/vacations',
  '/finance/tableau-de-bord', '/finance/frais', '/finance/paie-enseignants', '/finance/paie-personnel', '/finance/journal', '/finance/transports',
  '/logistique/tableau-de-bord', '/logistique/bus', '/logistique/trajets', '/logistique/affectations', '/logistique/couts',
  '/parametres/referentiel', '/parametres/classes', '/parametres/enseignement', '/parametres/personnes', '/parametres/utilisateurs',
  '/parametres/tarifs', '/parametres/etablissement', '/parametres/audit',
];
// Fiches de détail : on suit le premier lien de la liste vers une fiche.
const FICHES = [['/scolarite/etudiants', /\/scolarite\/etudiants\/\d+/], ['/rh/enseignants', /\/rh\/enseignants\/\d+/],
  ['/rh/personnel', /\/rh\/personnel\/\d+/], ['/finance/frais', /\/finance\/frais\/\d+/]];

const nom = (chemin) => chemin.replace(/^\//, '').replace(/\//g, '_') || 'lanceur';
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const erreurs = [];
p.on('pageerror', (e) => erreurs.push(`${p.url()} : ${String(e).slice(0, 160)}`));
await p.goto(`${base}/login`);
await p.getByLabel('Identifiant').fill(compte);
await p.getByLabel('Mot de passe', { exact: true }).fill(MOT_DE_PASSE);
await p.getByRole('button', { name: 'Se connecter' }).click();
await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60_000 });

async function capturer(chemin, fichier) {
  await p.goto(`${base}${chemin}`);
  await p.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
  await p.waitForTimeout(800);
  // Hauteur réelle : la zone principale défile dans la coque.
  const hauteur = await p.evaluate(() => Math.max(...[...document.querySelectorAll('main, body')].map((n) => n.scrollHeight)));
  await p.setViewportSize({ width: 1440, height: Math.min(Math.max(hauteur + 80, 900), 4000) });
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(sortie, `${fichier}.png`), fullPage: true });
  await p.setViewportSize({ width: 1440, height: 900 });
}

for (const chemin of ROUTES) await capturer(chemin, nom(chemin)).catch((e) => erreurs.push(`${chemin} : ${String(e).split('\n')[0]}`));
for (const [liste, motif] of FICHES) {
  await p.goto(`${base}${liste}`);
  await p.waitForTimeout(1500);
  const lien = await p.$$eval('a[href]', (as, src) => as.map((a) => a.getAttribute('href')).find((h) => new RegExp(src).test(h)), motif.source);
  if (lien) await capturer(lien, `${nom(liste)}_fiche`).catch((e) => erreurs.push(`${lien} : ${String(e).split('\n')[0]}`));
  else erreurs.push(`${liste} : aucun lien de fiche trouvé`);
}
await b.close();
console.log(erreurs.length ? erreurs.join('\n') : 'aucune erreur');
