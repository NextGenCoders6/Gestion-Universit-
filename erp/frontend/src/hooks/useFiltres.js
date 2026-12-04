/** État des filtres d'une liste : valeurs, changement d'un filtre, remise à zéro, et s'il y en a d'actifs. */
import { useCallback, useState } from 'react';

export function useFiltres(initiaux) {
  const [valeurs, setValeurs] = useState(initiaux);
  const changer = useCallback((cle) => (valeur) => setValeurs((p) => ({ ...p, [cle]: valeur })), []);
  const effacer = useCallback(() => setValeurs(initiaux), [initiaux]);
  const actifs = Object.keys(initiaux).some((k) => valeurs[k] !== initiaux[k]);
  return { valeurs, changer, effacer, actifs };
}
