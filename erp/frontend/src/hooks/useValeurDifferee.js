/** Renvoie `valeur` une fois qu'elle n'a plus changé pendant `delaiMs` (recherche pendant la frappe). */
import { useEffect, useState } from 'react';

export function useValeurDifferee(valeur, delaiMs = 300) {
  const [differee, setDifferee] = useState(valeur);
  useEffect(() => {
    const minuteur = setTimeout(() => setDifferee(valeur), delaiMs);
    return () => clearTimeout(minuteur);
  }, [valeur, delaiMs]);
  return differee;
}
