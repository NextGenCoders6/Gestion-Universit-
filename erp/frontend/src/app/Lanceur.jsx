/**
 * Entrée de l'application (« / ») : il n'y a plus d'écran des modules. On entre directement dans le
 * premier espace de la personne (Mon espace, sinon son premier module) ; la barre latérale montre
 * ensuite tous ses espaces à la suite. Seul un compte sans aucun espace voit une page, qui le lui dit.
 */
import { Navigate } from 'react-router-dom';
import { Inbox } from '@/components/ui/icons';
import pictogrammeUccb from '@/assets/marque/pictogramme-uccb.svg';
import useAuthStore from '@/store/authStore';
import { espacesAccessibles } from './modules';
import MenuUtilisateur from './MenuUtilisateur';

export default function Lanceur() {
  const user = useAuthStore((state) => state.user);
  const espaces = espacesAccessibles(user);
  if (espaces.length > 0) return <Navigate to={espaces[0].chemin} replace />;

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-border bg-card px-4 md:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <img src={pictogrammeUccb} alt="" className="size-8 shrink-0" />
          <p className="truncate text-[15px] font-semibold text-foreground">UCCB <span className="font-normal text-muted-foreground">ERP</span></p>
        </div>
        <MenuUtilisateur />
      </header>
      <main className="mx-auto max-w-xl px-4 py-16 md:px-8">
        <div className="carte flex flex-col items-center gap-3 px-6 py-16 text-center">
          <Inbox className="size-10 text-muted-foreground" aria-hidden="true" />
          <h1 className="text-lg font-semibold text-foreground">Aucun module attribué</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            Votre compte n’a encore accès à aucun module. Contactez l’administrateur pour obtenir vos droits.
          </p>
        </div>
      </main>
    </div>
  );
}
