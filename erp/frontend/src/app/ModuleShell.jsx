/**
 * Layout d'un module : barre latérale vert profond propre au module, barre supérieure
 * translucide avec fil d'Ariane, zone de contenu sur la toile, toasts et confirmations.
 * La couleur du module (modules.js → couleur) est posée dans --module : tuiles, accents.
 */
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import { ConfirmDialogHost } from '@/components/shared/ConfirmDialog';
import { ChevronRight, LayoutGrid, Menu } from '@/components/ui/icons';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import pictogrammeUccb from '@/assets/marque/pictogramme-uccb.svg';
import BandeTricolore from '@/components/shared/BandeTricolore';
import useAuthStore, { niveauxModule } from '@/store/authStore';
import { cn } from '@/lib/utils';
import MenuUtilisateur from './MenuUtilisateur';
import { espacePersonnelSeul, menuVisible, styleModule } from './modules';

function ModuleSidebar({ module, onNavigate }) {
  const niveaux = useAuthStore((state) => niveauxModule(state, module.code));
  // « Tous les modules » ramènerait aussitôt ici : inutile sans autre module.
  const seulEspace = useAuthStore((state) => espacePersonnelSeul(state.user));
  const items = menuVisible(module, niveaux);
  const IconeModule = module.icone;

  return (
    <aside className="relative flex h-full w-[264px] select-none flex-col overflow-hidden bg-sidebar text-sidebar-foreground">
      {/* Halo discret aux couleurs du module, en haut de la barre. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-module/25 to-transparent" />
      <BandeTricolore surFonce className="absolute inset-x-0 top-0 z-10 h-1" />

      {/* Une seule ligne d'en-tête : le pictogramme UCCB porte la marque, l'icône du module
          en pastille sur son coin dit où l'on est ; le nom du module passe devant « UCCB · ERP ». */}
      <div className="relative flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5">
        <span className="relative shrink-0">
          <span className="flex size-10 items-center justify-center rounded-lg bg-white p-1 shadow-sm">
            <img src={pictogrammeUccb} alt="" className="size-full" />
          </span>
          {IconeModule && (
            <span aria-hidden className="absolute -bottom-1.5 -right-1.5 flex size-5 items-center justify-center rounded-md bg-module text-white ring-2 ring-sidebar">
              <IconeModule className="size-3" />
            </span>
          )}
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[15px] font-semibold tracking-tight">{module.libelle}</p>
          <p className="truncate text-xs text-sidebar-muted">
            <span className="font-semibold">UCCB</span> <span>· ERP</span>
          </p>
          <span className="sr-only">Université Catholique du Congo-Brazzaville</span>
        </div>
      </div>

      <nav className="relative flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        {items.map((item) => {
          const Icone = item.icone;
          return (
            <NavLink
              key={item.chemin}
              to={`${module.chemin}/${item.chemin}`}
              onClick={onNavigate}
              className={({ isActive }) => cn(
                'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm shadow-black/20 before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-module'
                  : 'text-sidebar-muted hover:bg-white/[0.06] hover:text-white',
              )}
            >
              {Icone && <Icone className="h-[18px] w-[18px] shrink-0 opacity-90" />}
              <span className="truncate">{item.libelle}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* La déconnexion est dans le menu du compte (barre du haut), pas ici. */}
      {!seulEspace && (
        <div className="relative border-t border-white/10 p-3">
          <Link
            to="/"
            onClick={onNavigate}
            aria-label="Retour aux modules"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-muted transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <LayoutGrid className="h-[18px] w-[18px] shrink-0" />
            <span>Tous les modules</span>
          </Link>
        </div>
      )}
    </aside>
  );
}

/** Entrée du menu qui contient la page, et vrai si la page est plus profonde (fiche, détail…). */
function emplacement(module, pathname) {
  const item = module.menu.find((i) => pathname.startsWith(`${module.chemin}/${i.chemin}`));
  if (!item) return { item: null, profonde: false };
  const base = `${module.chemin}/${item.chemin}`;
  return { item, base, profonde: pathname.replace(/\/+$/, '') !== base };
}

/** Gauche de la barre : le nom du module ; sous une entrée du menu (fiche, détail…), un fil
 *  d'Ariane « Module › Entrée » dont l'entrée ramène à sa liste. Au premier niveau, le menu
 *  latéral et le titre de la page disent déjà où l'on est. */
function Emplacement({ module }) {
  const { pathname } = useLocation();
  const { item, base, profonde } = emplacement(module, pathname);
  const nomModule = (
    <span className="flex min-w-0 items-center gap-2">
      <span aria-hidden className="size-2 shrink-0 rounded-full bg-module" />
      <span className="truncate">{module.libelle}</span>
    </span>
  );
  if (!profonde) return <p className="min-w-0 text-sm font-semibold tracking-tight text-foreground">{nomModule}</p>;
  return (
    <nav aria-label="Fil d’Ariane" className="flex min-w-0 items-center gap-1.5 text-sm">
      <span className="hidden text-muted-foreground sm:flex">{nomModule}</span>
      <ChevronRight aria-hidden className="hidden size-4 shrink-0 text-muted-foreground/60 sm:block" />
      <Link to={base} className="truncate rounded-sm font-semibold tracking-tight text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {item.libelle}
      </Link>
    </nav>
  );
}

export default function ModuleShell({ module, children }) {
  const [menuMobile, setMenuMobile] = useState(false);
  const annee = useAuthStore((state) => state.user?.annee_courante);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-foreground" style={styleModule(module)}>
      <div className="hidden md:flex md:shrink-0">
        <ModuleSidebar module={module} />
      </div>

      {/* Menu mobile : tiroir Radix (focus piégé, Échap et clic à côté le ferment). */}
      <Sheet open={menuMobile} onOpenChange={setMenuMobile}>
        <SheetContent side="left" showCloseButton={false}
          className="w-auto gap-0 border-0 p-0 data-[side=left]:w-auto md:hidden">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <ModuleSidebar module={module} onNavigate={() => setMenuMobile(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-40 grid h-16 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-md md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuMobile(true)}
              className="-ml-2 rounded-md p-2 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
              aria-label="Ouvrir le menu de navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Emplacement module={module} />
          </div>
          {/* Centre : l'année académique en cours, commune à tous les écrans. */}
          <p className="hidden text-sm text-muted-foreground md:block">
            {annee && <>Année <span className="chiffres font-medium text-foreground">{annee}</span></>}
          </p>
          <div className="flex justify-end">
            <MenuUtilisateur />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1440px] p-4 md:p-8">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>

      <Toaster />
      <ConfirmDialogHost />
    </div>
  );
}
