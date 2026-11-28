// Parcours d'audit : pour chaque profil, découvre tous les écrans accessibles
// (liens de la barre latérale, du lanceur, de Mon espace, des tableaux), capture
// chaque écran en bureau / mobile / sombre, ouvre chaque onglet, menu, liste et
// dialogue visible, et relève les anomalies mesurables (axe, console, réseau,
// débordement, cibles trop petites, textes tronqués).
//
// Sortie : $AUDIT_DOSSIER/<profil>/*.png et $AUDIT_DOSSIER/<profil>/rapport.json.
// Aucune action destructive : les libellés de LIBELLES_INTERDITS ne sont jamais
// cliqués, les formulaires ne sont jamais soumis.
import AxeBuilder from '@axe-core/playwright';
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MOT_DE_PASSE, PROFILS, PROFILS_REFUSES } from './profils.js';

const DOSSIER = process.env.AUDIT_DOSSIER;
const FILTRE = process.env.AUDIT_PROFILS?.split(',').map((p) => p.trim()).filter(Boolean);
const MAX_ECRANS = Number(process.env.AUDIT_MAX_ECRANS ?? 60);
const MAX_INTERACTIONS = Number(process.env.AUDIT_MAX_INTERACTIONS ?? 30);

const BUREAU = { width: 1440, height: 900 };
const MOBILE = { width: 375, height: 812 };

const LIBELLES_INTERDITS = new RegExp([
  'supprim', 'effac', 'retir', 'd[ée]sactiv', 'r[ée]activ', 'valid', 'cl[ôo]tur', 'enregistr', 'confirm',
  'pay', 'encaiss', 'g[ée]n[ée]r', 'publi', 'envoy', 'import', 'd[ée]connect', 'r[ée]initialis', 'archiv',
  'verrouill', 'appliqu', 'calcul', 'promouv', 'd[ée]lib[ée]r', 't[ée]l[ée]charg', 'export', 'imprim',
  'annul', 'rejet', 'refus', 'accept', 'approuv', 'sign', 'affect', 'dupliqu', 'copier', 'vider',
].join('|'), 'i');

const RE_CONSULTER = /^(ouvrir|voir|consulter|afficher|d[ée]tail)/i;

const SELECTEUR_INTERACTIONS = [
  'main [role="tab"]', 'main button', 'main [role="combobox"]', 'main [aria-haspopup]',
  'header [aria-haspopup]',
].join(', ');

const ouvert = '[role="dialog"]:visible, [role="alertdialog"]:visible, [role="menu"]:visible, [role="listbox"]:visible';

function slug(texte) {
  return (texte || 'sans-nom').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'sans-nom';
}

// /rh/enseignants/12 et /rh/enseignants/37 sont le même écran.
function motif(chemin) {
  return chemin.split('/').map((s) => (/^\d+$|^[0-9a-f-]{16,}$/i.test(s) ? ':id' : s)).join('/');
}

function nomEcran(chemin) {
  const m = motif(chemin).replace(/:id/g, 'detail');
  return m === '/' ? 'lanceur' : slug(m);
}

async function connecter(page, identifiant) {
  await page.goto('/login');
  await page.getByLabel('Identifiant').fill(identifiant);
  await page.getByLabel('Mot de passe', { exact: true }).fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

async function stabiliser(page) {
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
}

async function mesures(page) {
  return page.evaluate(() => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const decrire = (el) => (el.getAttribute('aria-label') || el.innerText || el.tagName).trim().slice(0, 60);
    const petitesCibles = [...document.querySelectorAll('a, button, [role="tab"], [role="combobox"], input, select')]
      .filter(visible)
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width < 24 || r.height < 24; })
      .slice(0, 15)
      .map((el) => { const r = el.getBoundingClientRect(); return `${decrire(el)} (${Math.round(r.width)}×${Math.round(r.height)})`; });
    const tronques = [...document.querySelectorAll('body *')]
      .filter((el) => el.children.length === 0 && visible(el) && el.scrollWidth > el.clientWidth + 1
        && getComputedStyle(el).overflow !== 'visible')
      .slice(0, 15)
      .map(decrire);
    const debordement = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    const titre = document.querySelector('main h1, h1')?.innerText?.trim() ?? null;
    return { titre, debordement, petitesCibles, tronques };
  });
}

async function axe(page, regles) {
  try {
    let constructeur = new AxeBuilder({ page });
    if (regles) constructeur = constructeur.withRules(regles);
    const { violations } = await constructeur.analyze();
    return violations.map((v) => ({
      regle: v.id, impact: v.impact, aide: v.help, noeuds: v.nodes.length,
      exemples: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
    }));
  } catch (e) {
    return [{ regle: 'axe-echec', aide: String(e).slice(0, 200) }];
  }
}

function journaliser(page, ecouteur) {
  page.on('console', (msg) => { if (msg.type() === 'error') ecouteur.console?.push(msg.text().slice(0, 300)); });
  page.on('pageerror', (err) => ecouteur.console?.push(`pageerror: ${String(err).slice(0, 300)}`));
  page.on('response', (rep) => {
    if (rep.status() >= 400 && rep.url().includes('/api/')) {
      ecouteur.reseau?.push(`${rep.status()} ${rep.request().method()} ${new URL(rep.url()).pathname}`);
    }
  });
}

async function capturer(page, dossier, nom, ecran, pleinePage = true) {
  const fichier = `${nom}.png`;
  // Le shell défile dans un conteneur interne (hauteur 100vh) : fullPage seul
  // s'arrête au bas de la fenêtre. On agrandit donc la fenêtre à la hauteur du
  // plus long conteneur défilant, le temps de la capture.
  const taille = page.viewportSize();
  let agrandie = false;
  if (pleinePage && taille) {
    const surplus = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('*')]
      .filter((el) => /(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1)
      .map((el) => el.scrollHeight - el.clientHeight)));
    if (surplus > 0) {
      await page.setViewportSize({ width: taille.width, height: Math.min(taille.height + surplus, 8000) });
      await page.waitForTimeout(250);
      agrandie = true;
    }
  }
  await page.screenshot({ path: path.join(dossier, fichier), fullPage: pleinePage, animations: 'disabled' }).catch(() => {});
  if (agrandie) await page.setViewportSize(taille);
  ecran.captures.push(fichier);
  return fichier;
}

async function liensInternes(page) {
  const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
  return [...new Set(hrefs)]
    .filter((h) => h && h.startsWith('/') && !h.startsWith('//'))
    .map((h) => h.split('#')[0].split('?')[0])
    .filter((h) => !/^\/(login|api|media|admin)\b/.test(h) && !/\.(pdf|csv|xlsx?|docx?)$/i.test(h));
}

async function fermer(page) {
  for (let i = 0; i < 3 && (await page.locator(ouvert).count()); i += 1) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
}

async function explorerInteractions(page, dossier, base, ecran, urlEcran, aDecouvrir) {
  const vus = new Set();
  const elements = page.locator(SELECTEUR_INTERACTIONS);
  const total = Math.min(await elements.count(), 120);
  for (let i = 0; i < total && ecran.interactions.length < MAX_INTERACTIONS; i += 1) {
    const el = elements.nth(i);
    try {
      if (!(await el.isVisible()) || (await el.isDisabled())) continue;
      const infos = await el.evaluate((n) => ({
        role: n.getAttribute('role') || n.tagName.toLowerCase(),
        type: n.getAttribute('type'),
        libelle: (n.getAttribute('aria-label') || n.innerText || n.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 60),
        dansFormulaire: !!n.closest('form'),
        dansLigne: !!n.closest('tbody tr, [role="row"]'),
      }));
      // Les boutons répétés à chaque ligne (« Actions pour BAKALA Jonas ») ne
      // sont explorés qu'une fois par écran.
      const cle = infos.dansLigne
        ? `ligne:${infos.role}:${infos.libelle.split(' ').slice(0, 2).join(' ')}`
        : `${infos.role}:${infos.libelle}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      if (infos.type === 'submit' || LIBELLES_INTERDITS.test(infos.libelle)) {
        ecran.ignores.push(infos.libelle || infos.role);
        continue;
      }
      await el.click({ timeout: 2000 });
      await page.waitForTimeout(450);
      const nouvelleUrl = new URL(page.url());
      const etat = (await page.locator('[role="dialog"]:visible, [role="alertdialog"]:visible').count()) ? 'dialogue'
        : (await page.locator('[role="menu"]:visible, [role="listbox"]:visible').count()) ? 'menu'
          : infos.role === 'tab' ? 'onglet'
            : nouvelleUrl.pathname !== new URL(urlEcran).pathname ? 'navigation' : 'clic';
      let capture = null;
      if (etat === 'navigation') {
        aDecouvrir.push(nouvelleUrl.pathname);
      } else if (etat !== 'clic' || (await page.locator(ouvert).count())) {
        capture = await capturer(page, dossier, `${base}__${etat}-${slug(infos.libelle)}`, ecran, etat === 'onglet');
        if (etat === 'menu') {
          // Une entrée de consultation (« Ouvrir le dossier », « Voir la fiche »)
          // mène aux écrans de détail : on la suit pour les découvrir.
          const consulter = page.getByRole('menuitem', { name: RE_CONSULTER }).first();
          if (await consulter.isVisible().catch(() => false)) {
            await consulter.click({ timeout: 2000 });
            await page.waitForTimeout(450);
            const cible = new URL(page.url()).pathname;
            if (cible !== new URL(urlEcran).pathname) aDecouvrir.push(cible);
          }
        }
        if (etat === 'dialogue') {
          const a11y = await axe(page);
          if (a11y.length) ecran.axeDialogues.push({ libelle: infos.libelle, violations: a11y });
        }
      }
      ecran.interactions.push({ libelle: infos.libelle, role: infos.role, etat, capture });
      await fermer(page);
      if (page.url() !== urlEcran) {
        await page.goto(urlEcran);
        await stabiliser(page);
      }
    } catch (e) {
      ecran.erreurs.push(`interaction ${i}: ${String(e).split('\n')[0].slice(0, 200)}`);
      await fermer(page).catch(() => {});
      if (page.url() !== urlEcran) await page.goto(urlEcran).catch(() => {});
    }
  }
}

async function auditerEcran(page, dossier, chemin, journal, aDecouvrir, menusVus) {
  const base = nomEcran(chemin);
  const ecran = {
    route: motif(chemin), url: chemin, captures: [], interactions: [], ignores: [],
    console: [], reseau: [], erreurs: [], axeDialogues: [],
  };
  journal.console = ecran.console;
  journal.reseau = ecran.reseau;

  await page.setViewportSize(BUREAU);
  await page.goto(chemin);
  await stabiliser(page);
  ecran.urlFinale = new URL(page.url()).pathname;
  aDecouvrir.push(...(await liensInternes(page)));

  // Bureau
  Object.assign(ecran, await mesures(page));
  await capturer(page, dossier, `${base}__bureau`, ecran);
  ecran.axe = await axe(page);

  // Sombre (la classe .dark pilote le thème, cf. tailwind darkMode: 'class')
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(200);
  await capturer(page, dossier, `${base}__sombre`, ecran);
  ecran.axeSombre = await axe(page, ['color-contrast']);
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  // Mobile
  await page.setViewportSize(MOBILE);
  await page.waitForTimeout(300);
  ecran.mobile = await mesures(page);
  await capturer(page, dossier, `${base}__mobile`, ecran);
  const module = chemin.split('/')[1] || 'lanceur';
  const burger = page.getByRole('button', { name: 'Ouvrir le menu de navigation' });
  if (!menusVus.has(module) && (await burger.isVisible().catch(() => false))) {
    menusVus.add(module);
    await burger.click();
    await page.waitForTimeout(400);
    await capturer(page, dossier, `${base}__mobile-menu`, ecran, false);
    await fermer(page);
  }

  // Interactions (bureau)
  await page.setViewportSize(BUREAU);
  await page.waitForTimeout(200);
  await explorerInteractions(page, dossier, base, ecran, page.url(), aDecouvrir);
  return ecran;
}

function ecrire(dossier, rapport) {
  writeFileSync(path.join(dossier, 'rapport.json'), JSON.stringify(rapport, null, 2));
}

const retenir = (p) => !FILTRE || FILTRE.includes(p);

test('pages publiques', async ({ page }) => {
  test.skip(FILTRE && !FILTRE.includes('public'), 'filtre AUDIT_PROFILS');
  const dossier = path.join(DOSSIER, 'public');
  mkdirSync(dossier, { recursive: true });
  const journal = {};
  journaliser(page, journal);
  const rapport = { profil: 'public', ecrans: [] };
  for (const chemin of ['/login', '/mot-de-passe-oublie', '/activation']) {
    const ecran = { route: chemin, url: chemin, captures: [], console: [], reseau: [], erreurs: [] };
    journal.console = ecran.console;
    journal.reseau = ecran.reseau;
    const base = nomEcran(chemin);
    await page.setViewportSize(BUREAU);
    await page.goto(chemin);
    await stabiliser(page);
    Object.assign(ecran, await mesures(page));
    await capturer(page, dossier, `${base}__bureau`, ecran);
    ecran.axe = await axe(page);
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await capturer(page, dossier, `${base}__sombre`, ecran);
    await page.evaluate(() => document.documentElement.classList.remove('dark'));
    await page.setViewportSize(MOBILE);
    ecran.mobile = await mesures(page);
    await capturer(page, dossier, `${base}__mobile`, ecran);
    if (chemin === '/login') {
      await page.setViewportSize(BUREAU);
      await page.getByRole('button', { name: 'Se connecter' }).click();
      await page.waitForTimeout(400);
      await capturer(page, dossier, `${base}__erreurs-vides`, ecran);
    }
    rapport.ecrans.push(ecran);
  }
  ecrire(dossier, rapport);
});

for (const profil of PROFILS_REFUSES) {
  test(`connexion refusée — ${profil}`, async ({ page }) => {
    test.skip(!retenir(profil), 'filtre AUDIT_PROFILS');
    const dossier = path.join(DOSSIER, profil);
    mkdirSync(dossier, { recursive: true });
    const ecran = { route: '/login', url: '/login', captures: [], erreurs: [] };
    await connecter(page, profil);
    await page.waitForTimeout(1500);
    ecran.message = await page.locator('[role="alert"]').allInnerTexts().catch(() => []);
    await capturer(page, dossier, 'login__refus', ecran);
    await page.setViewportSize(MOBILE);
    await capturer(page, dossier, 'login__refus-mobile', ecran);
    ecrire(dossier, { profil, ecrans: [ecran] });
  });
}

for (const profil of PROFILS) {
  test(`parcours — ${profil}`, async ({ page }) => {
    test.skip(!retenir(profil), 'filtre AUDIT_PROFILS');
    const dossier = path.join(DOSSIER, profil);
    mkdirSync(dossier, { recursive: true });
    const journal = {};
    journaliser(page, journal);
    const rapport = { profil, debut: new Date().toISOString(), ecrans: [], erreurs: [] };

    await connecter(page, profil);
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15_000 });
    await stabiliser(page);

    const aDecouvrir = ['/', new URL(page.url()).pathname];
    const motifsVus = new Set();
    const menusVus = new Set();
    while (aDecouvrir.length && rapport.ecrans.length < MAX_ECRANS) {
      const chemin = aDecouvrir.shift();
      const m = motif(chemin);
      if (motifsVus.has(m)) continue;
      motifsVus.add(m);
      try {
        const ecran = await auditerEcran(page, dossier, chemin, journal, aDecouvrir, menusVus);
        // Une redirection (ex. /moi → /moi/accueil) mène au même écran qu'un autre motif.
        motifsVus.add(motif(ecran.urlFinale));
        rapport.ecrans.push(ecran);
      } catch (e) {
        rapport.erreurs.push(`${chemin}: ${String(e).split('\n')[0].slice(0, 200)}`);
      }
      ecrire(dossier, rapport);
    }
    rapport.fin = new Date().toISOString();
    ecrire(dossier, rapport);
  });
}
