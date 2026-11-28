// Parcours d'audit UI/UX : chaque profil, chaque écran, chaque interaction visible.
//
//   cd erp/frontend && npm run audit-ui
//   AUDIT_PROFILS=etudiant,finance_responsable npm run audit-ui   (sous-ensemble)
//
// Serveurs jetables sur des ports à part (Django 8012 sur une SQLite temporaire
// remplie par seed_complet, Vite 3012) : les clics ne touchent jamais la base
// du travail quotidien.
import { defineConfig, devices } from '@playwright/test';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.env.AUDIT_BASE ??= mkdtempSync(path.join(tmpdir(), 'erp-audit-'));
if (!process.env.AUDIT_DOSSIER) {
  const horodatage = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  process.env.AUDIT_DOSSIER = path.resolve(import.meta.dirname, 'resultats', horodatage);
}
mkdirSync(process.env.AUDIT_DOSSIER, { recursive: true });

const BACKEND = path.resolve(import.meta.dirname, '../../backend');
const PYTHON = `"${process.platform === 'win32'
  ? path.join(BACKEND, '.venv', 'Scripts', 'python.exe')
  : path.join(BACKEND, '.venv', 'bin', 'python')}"`;
const ENV_DJANGO = {
  DB_ENGINE: 'sqlite',
  DB_SQLITE_PATH: path.join(process.env.AUDIT_BASE, 'audit.sqlite3'),
  DEBUG: 'True',
  SECRET_KEY: 'cle-audit-jetable',
  ALLOWED_HOSTS: '127.0.0.1,localhost',
  BASE_URL: 'http://127.0.0.1:8012',
};

export default defineConfig({
  testDir: '.',
  testMatch: 'parcours.spec.js',
  outputDir: path.join(process.env.AUDIT_DOSSIER, '.playwright'),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 20 * 60_000,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3012',
    viewport: { width: 1440, height: 900 },
    locale: 'fr-FR',
    timezoneId: 'Africa/Kinshasa',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      command: `${PYTHON} manage.py migrate -v0 && ${PYTHON} manage.py seed_complet --reset && ${PYTHON} manage.py runserver 127.0.0.1:8012 --noreload`,
      cwd: BACKEND,
      env: ENV_DJANGO,
      // /api/core/modules/ exige une connexion : 401 prouve que le serveur répond.
      url: 'http://127.0.0.1:8012/api/core/modules/',
      // seed_complet peut dépasser 5 min sur une machine chargée.
      timeout: 900_000,
      reuseExistingServer: false,
    },
    {
      command: 'npx vite --port 3012 --strictPort --host 127.0.0.1',
      cwd: path.resolve(import.meta.dirname, '..'),
      env: { ERP_API_URL: 'http://127.0.0.1:8012' },
      url: 'http://127.0.0.1:3012/login',
      timeout: 120_000,
      reuseExistingServer: false,
    },
  ],
});
