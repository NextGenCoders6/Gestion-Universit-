/** En-tête de l'accueil : la semaine en cours comme titre (le contexte, pas une salutation),
 *  la date du jour dessous. Le nom de la personne est déjà dans la barre du haut. */
import { dateLongue } from '@/lib/dates';

const lundiDe = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));

export default function EnTeteAccueil() {
  const maintenant = new Date();
  const lundi = lundiDe(maintenant);
  const titre = `Semaine du ${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(lundi)}`;
  return (
    <header className="space-y-1.5">
      <h1 className="titre-page text-balance text-3xl">{titre}</h1>
      <p className="text-sm text-muted-foreground first-letter:uppercase">{dateLongue(maintenant)}</p>
    </header>
  );
}
