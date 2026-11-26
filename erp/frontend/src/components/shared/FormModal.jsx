/**
 * src/components/shared/FormModal.jsx
 * * Modale de formulaire générique et réutilisable basée sur le Dialog de shadcn/ui.
 * Gère les états de validation, de chargement (pending) et les actions destructives.
 *
 * La modale porte elle-même le <form> : Entrée dans un champ valide, comme le bouton
 * de confirmation. Les enfants ne doivent donc pas ouvrir leur propre <form>
 * (formulaires imbriqués interdits en HTML).
 */

import React from 'react';
import { Loader2 } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

/** Libellé du bouton de confirmation pendant un enregistrement, le même dans toutes les modales. */
export const LIBELLE_ATTENTE = 'Enregistrement…';

export default function FormModal({
  open,
  onClose,
  title,
  description = null,
  children,
  onConfirm,
  confirmLabel = "Enregistrer",
  isPending = false,
  isDestructive = false,
}) {
  /** Soumission par Entrée ou par le bouton ; ignorée pendant un envoi pour ne pas l'envoyer deux fois. */
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isPending) onConfirm?.();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-lg gap-6">
        <form onSubmit={handleSubmit} noValidate className="contents">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-tight">
              {title}
            </DialogTitle>
            {description && (
              <DialogDescription className="text-sm text-muted-foreground mt-1">
                {description}
              </DialogDescription>
            )}
          </DialogHeader>

          {/* Corps de la modale avec défilement interne sécurisé pour les longs formulaires */}
          <div className="overflow-y-auto max-h-[60vh] pr-1 -mr-1 py-1">
            {children}
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isPending}
            >
              Annuler
            </Button>

            <Button
              type="submit"
              variant={isDestructive ? "destructive" : "default"}
              disabled={isPending}
              className="min-w-[100px]"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {LIBELLE_ATTENTE}
                </>
              ) : (
                confirmLabel
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
