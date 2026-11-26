/**
 * Garde des modifications non enregistrées : demande confirmation avant de
 * quitter la page (navigation interne ou fermeture de l'onglet).
 *
 * Seul un changement de page est bloqué : les paramètres d'URL d'une même page
 * (classe, EC…) passent par confirmerAbandon(), appelé par la page elle-même.
 * Nécessite un routeur « data » (createBrowserRouter / createMemoryRouter).
 */
import { useCallback, useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { confirmer } from '@/lib/confirmer';

const MESSAGE = 'Des modifications ne sont pas enregistrées. Quitter quand même ?';

export function useGardeModifications(actif, message = MESSAGE) {
  const demander = useCallback(() => confirmer({
    titre: message, libelleConfirmer: 'Quitter sans enregistrer', libelleAnnuler: 'Rester', destructif: true,
  }), [message]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => (
    actif && currentLocation.pathname !== nextLocation.pathname
  ));

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    demander().then((ok) => (ok ? blocker.proceed() : blocker.reset()));
  }, [blocker, demander]);

  // Fermeture ou rechargement de l'onglet : avertissement natif du navigateur.
  useEffect(() => {
    if (!actif) return undefined;
    const avertir = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', avertir);
    return () => window.removeEventListener('beforeunload', avertir);
  }, [actif]);

  /** Pour un changement interne à la page : résout true si rien n'est en cours ou si l'on confirme. */
  const confirmerAbandon = useCallback(() => (actif ? demander() : Promise.resolve(true)), [actif, demander]);

  return { confirmerAbandon };
}
