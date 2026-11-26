/**
 * Suit une media query CSS (ex. « (max-width: 767px) ») et renvoie si elle
 * correspond. Sans matchMedia (tests jsdom, rendu serveur), renvoie `defaut`.
 */
import { useCallback, useSyncExternalStore } from 'react';

export function useMediaQuery(requete, defaut = false) {
  const disponible = typeof window !== 'undefined' && typeof window.matchMedia === 'function';
  const abonner = useCallback((avertir) => {
    if (!disponible) return () => {};
    const liste = window.matchMedia(requete);
    liste.addEventListener('change', avertir);
    return () => liste.removeEventListener('change', avertir);
  }, [requete, disponible]);
  const lire = () => (disponible ? window.matchMedia(requete).matches : defaut);
  return useSyncExternalStore(abonner, lire, () => defaut);
}

/** Écran plus étroit que le point de rupture `md` de Tailwind (768 px). */
export const useEcranEtroit = () => useMediaQuery('(max-width: 767px)');
