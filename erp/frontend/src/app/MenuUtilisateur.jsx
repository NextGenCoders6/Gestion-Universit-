import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LogOut } from '@/components/ui/icons';
import { logout } from '@/api/auth';
import useAuthStore from '@/store/authStore';

function initiales(nom = '') {
  return nom.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}

/** Nom, avatar et menu de déconnexion — repris de la barre supérieure de l'EDT. */
export default function MenuUtilisateur() {
  const user = useAuthStore((state) => state.user);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-right transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {/* Qui est connecté : le nom, et dessous le profil (« Étudiante · L1 MIP », « Chef de département · … »). */}
          <span className="hidden min-w-0 flex-col items-end leading-tight sm:flex">
            <span className="max-w-[16rem] truncate text-sm font-semibold text-foreground">{user?.nom_complet}</span>
            {user?.profil && <span className="max-w-[16rem] truncate text-xs text-muted-foreground">{user.profil}</span>}
          </span>
          {/* Nom accessible = texte visible (nom, profil) + « menu du compte » (WCAG 2.5.3). */}
          <span className="sr-only">Menu du compte</span>
          <Avatar aria-hidden className="h-9 w-9">
            {user?.photo && <AvatarImage src={user.photo} alt="" className="object-cover" />}
            <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
              {initiales(user?.nom_complet)}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="space-y-0.5">
          <span className="block truncate">{user?.username}</span>
          {/* Le profil reste lisible sur mobile, où la barre n'affiche que l'avatar. */}
          {user?.profil && <span className="block truncate text-xs font-normal text-muted-foreground">{user.profil}</span>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => logout()} className="text-destructive focus:text-destructive">
          <LogOut className="h-4 w-4" /> Déconnexion
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
