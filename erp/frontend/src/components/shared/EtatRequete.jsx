/**
 * États communs d'une requête TanStack Query : chargement (blocs animés,
 * aria-busy), erreur (alerte avec le message du serveur et « Réessayer »),
 * puis le contenu. Remplace les « Chargement… » écrits à la main, qui
 * restaient affichés pour toujours en cas d'erreur.
 *
 *   <EtatRequete requete={useQuery(...)} lignes={4}>{(data) => …}</EtatRequete>
 */
import { AlertCircle } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { erreursServeur } from '@/lib/erreurs';

export default function EtatRequete({ requete, lignes = 3, libelle = 'Chargement…', children }) {
  if (requete.isLoading) {
    return (
      <div aria-busy="true" aria-live="polite" className="space-y-3">
        <span className="sr-only">{libelle}</span>
        {Array.from({ length: lignes }).map((_, i) => (
          <div key={i} aria-hidden className="carte h-20 animate-pulse bg-muted/40" />
        ))}
      </div>
    );
  }

  if (requete.isError) {
    return (
      <div role="alert" className="carte flex flex-col items-start gap-3 border-destructive/30 bg-destructive/5 p-4 text-sm sm:flex-row sm:items-center">
        <AlertCircle aria-hidden className="size-5 shrink-0 text-destructive" />
        <p className="flex-1 font-medium text-destructive">
          {erreursServeur(requete.error).global ?? 'Les données n’ont pas pu être chargées.'}
        </p>
        <Button variant="outline" onClick={() => requete.refetch()} disabled={requete.isFetching}>Réessayer</Button>
      </div>
    );
  }

  // Requête désactivée (pas encore de sélection) : rien à montrer.
  if (requete.data === undefined) return null;
  return children(requete.data);
}
