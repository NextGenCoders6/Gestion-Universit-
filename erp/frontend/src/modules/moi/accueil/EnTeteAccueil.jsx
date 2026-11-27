/** En-tête de l'accueil : date du jour en toutes lettres et salutation au prénom
 *  (le nom complet est déjà dans la barre du haut) ; nom complet faute de prénom connu. */
import { dateLongue, salutation } from '@/lib/dates';
import useAuthStore from '@/store/authStore';

export default function EnTeteAccueil() {
  const user = useAuthStore((s) => s.user);
  const maintenant = new Date();
  const nom = user?.prenom || user?.nom_complet || '';
  return (
    <header className="space-y-1">
      <p className="text-sm font-medium text-muted-foreground">{dateLongue(maintenant)}</p>
      <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-foreground text-balance">
        {nom ? `${salutation(maintenant)}, ${nom}` : salutation(maintenant)}
      </h1>
    </header>
  );
}
