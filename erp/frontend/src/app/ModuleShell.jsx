/**
 * Layout d'un module : barre latérale vert profond propre au module, barre supérieure
 * translucide avec fil d'Ariane, zone de contenu sur la toile, toasts et confirmations.
 * La couleur du module (modules.js → couleur) est posée dans --module : tuiles, accents.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import { ConfirmDialogHost } from '@/components/shared/ConfirmDialog';
import { ChevronDown, ChevronRight, Menu } from '@/components/ui/icons';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import pictogrammeUccb from '@/assets/marque/pictogramme-uccb.svg';
import useAuthStore, { niveauxModule } from '@/store/authStore';
import { cn } from '@/lib/utils';
import MenuUtilisateur from './MenuUtilisateur';
import { espacesAccessibles, menuVisible, moduleVu, SEUIL_NAVIGATION_DIRECTE, styleModule } from './modules';

/** Une entrée de menu de la barre latérale. */
function LienMenu({ to, item, onNavigate }) {
  const Icone = item.icone;
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) => cn(
        'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150',
        isActive
          ? 'bg-primary text-primary-foreground shadow-sm shadow-black/20'
          : 'text-sidebar-muted hover:bg-white/[0.06] hover:text-white',
      )}
    >
      {Icone && <Icone className="h-[18px] w-[18px] shrink-0 opacity-90" />}
      <span className="truncate">{item.libelle}</span>
    </NavLink>
  );
}

/**
 * Section d'un espace dans la barre latérale : son nom (pastille de sa couleur), puis ses entrées.
 * Repliable seulement quand la personne a beaucoup d'espaces ; sinon tout reste déplié.
 */
const sectionsOuvertes = new Set();
const etatMenu = { defilement: 0 };

function SectionEspace({ espace, courant, repliable, onNavigate }) {
  const [ouvert, setOuvertEtat] = useState(() => {
    const v = courant || !repliable || sectionsOuvertes.has(espace.code);
    if (v) sectionsOuvertes.add(espace.code);
    return v;
  });
  const setOuvert = (maj) => setOuvertEtat((o) => {
    const v = typeof maj === 'function' ? maj(o) : maj;
    if (v) sectionsOuvertes.add(espace.code); else sectionsOuvertes.delete(espace.code);
    return v;
  });
  const titre = (
    <>
      <span className="flex-1 truncate">{espace.libelle}</span>
    </>
  );
  return (
    <section aria-label={espace.libelle} className="space-y-0.5">
      {repliable ? (
        <button type="button" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}
          className={cn('flex w-full items-center gap-2 rounded-md px-3 pb-1.5 pt-1 text-left text-xs font-semibold transition-colors hover:text-white',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', courant ? 'text-white' : 'text-sidebar-muted')}>
          {titre}
          <ChevronDown aria-hidden className={cn('size-4 shrink-0 transition-transform', ouvert && 'rotate-180')} />
        </button>
      ) : (
        <h2 className={cn('flex items-center gap-2 px-3 pb-1.5 pt-1 text-xs font-semibold', courant ? 'text-white' : 'text-sidebar-muted')}>
          {titre}
        </h2>
      )}
      {ouvert && espace.items.map((item) => (
        <LienMenu key={item.chemin} to={`${espace.chemin}/${item.chemin}`} item={item} onNavigate={onNavigate} />
      ))}
    </section>
  );
}

function ModuleSidebar({ module, onNavigate }) {
  const niveaux = useAuthStore((state) => niveauxModule(state, module.code));
  const user = useAuthStore((state) => state.user);
  // Tous les espaces de la personne, à la suite : on passe de l'un à l'autre sans repasser par
  // l'écran des modules. L'espace affiché est toujours présent (même hors de la liste des droits).
  // Ordre fixe (celui du registre, Mon espace en tête) : la section de l'espace affiché reste à sa
  // place quand on change d'espace, au lieu de remonter en haut du menu.
  const accessibles = espacesAccessibles(user);
  const courant = { ...module, items: menuVisible(module, niveaux) };
  const espaces = accessibles.some((e) => e.code === module.code)
    ? accessibles.map((e) => (e.code === module.code ? courant : e))
    : [...accessibles, courant];
  const plusieurs = espaces.length > 1;
  const navRef = useRef(null);
  useLayoutEffect(() => { if (navRef.current) navRef.current.scrollTop = etatMenu.defilement; }, []);
  // Peu d'espaces : tout est déplié et l'écran des modules n'a plus lieu d'être.
  const direct = espaces.length <= SEUIL_NAVIGATION_DIRECTE;

  return (
    <aside className="relative flex h-full w-[264px] select-none flex-col overflow-hidden bg-sidebar text-sidebar-foreground">
      {/* En-tête : la marque de l'université (sigle en gras, nom complet dessous, sur deux lignes).
          Le nom du module n'y figure plus : il est déjà dans la barre du haut et sur le lien actif du menu. */}
      <div className="relative flex min-h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5 py-3">
        <img src={pictogrammeUccb} alt="" className="size-10 shrink-0" />
        <div className="min-w-0 leading-tight">
          <p className="text-[15px] font-semibold">UCCB</p>
          {/* Coupure choisie entre « Catholique » et « du », plutôt qu'au trait d'union de Congo-Brazzaville. */}
          <p className="text-[11px] leading-snug text-sidebar-muted">
            <span className="block truncate">Université Catholique</span>{' '}
            <span className="block truncate">du Congo-Brazzaville</span>
          </p>
        </div>
      </div>

      <nav aria-label="Navigation" ref={navRef} onScroll={(e) => { etatMenu.defilement = e.currentTarget.scrollTop; }}
        className={cn('defilement-discret defilement-sombre relative flex-1 overflow-y-auto px-3 py-3', plusieurs ? 'space-y-5' : 'space-y-0.5')}>
        {plusieurs
          ? espaces.map((e) => (
            <SectionEspace key={e.code} espace={e} courant={e.code === module.code} repliable={!direct} onNavigate={onNavigate} />
          ))
          : espaces[0].items.map((item) => (
            <LienMenu key={item.chemin} to={`${module.chemin}/${item.chemin}`} item={item} onNavigate={onNavigate} />
          ))}
      </nav>

      {/* La déconnexion est dans le menu du compte (barre du haut), pas ici. */}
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
      <span className="truncate">{module.libelle}</span>
    </span>
  );
  if (!profonde) return <p className="min-w-0 text-sm font-semibold tracking-tight text-foreground">{nomModule}</p>;
  return (
    <nav aria-label="Fil d’Ariane" className="flex min-w-0 items-center gap-1.5 text-sm">
      <span className="hidden text-muted-foreground sm:flex">{nomModule}</span>
      <ChevronRight aria-hidden className="hidden size-4 shrink-0 text-muted-foreground/60 sm:block" />
      <Link to={base} className="block truncate rounded-sm py-0.5 font-semibold tracking-tight text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {item.libelle}
      </Link>
    </nav>
  );
}

export default function ModuleShell({ module: moduleRegistre, children }) {
  const [menuMobile, setMenuMobile] = useState(false);
  // Libellé adapté au profil (chef de département : « Emplois du temps des classes »).
  const niveaux = useAuthStore((state) => niveauxModule(state, moduleRegistre.code));
  const module = moduleVu(moduleRegistre, niveaux);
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
        <main className="defilement-discret flex-1 overflow-y-auto">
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
