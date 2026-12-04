/**
 * Bouton d'un reçu PDF, le même partout (Finance et espace étudiant).
 * Il ouvre d'abord un aperçu : on vérifie le nom, le montant et le numéro avant de télécharger
 * ou d'imprimer. La génération côté serveur prend quelques secondes : l'aperçu le dit
 * (« Préparation du reçu… ») et, en cas d'échec, propose de réessayer sans fermer la fenêtre.
 *
 * L'aperçu passe par le lecteur PDF du navigateur (<object>). Sans lecteur intégré (Chrome Android,
 * certains navigateurs mobiles), un encart le dit et propose d'ouvrir le reçu ou de le télécharger.
 *
 * `charger()` renvoie le PDF (Blob) ; `nomFichier` est le nom proposé au téléchargement.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Download, Eye, Loader2, Printer } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

export default function BoutonRecu({ charger, numero, nomFichier = `recu-${numero}.pdf`, libelle = 'Reçu', size = 'sm', className }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, setEtat] = useState('attente'); // attente | pret | erreur
  const [url, setUrl] = useState(null);
  const demande = useRef(0);

  const preparer = useCallback(async () => {
    const n = ++demande.current;
    setEtat('attente');
    try {
      const blob = await charger();
      if (n !== demande.current) return;
      setUrl(URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob], { type: 'application/pdf' })));
      setEtat('pret');
    } catch {
      if (n === demande.current) setEtat('erreur');
    }
  }, [charger]);

  // Le PDF est libéré à la fermeture (et au démontage).
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const ouvrir = (o) => {
    setOuvert(o);
    if (o) preparer();
    else { demande.current += 1; setUrl(null); setEtat('attente'); }
  };
  const telecharger = () => {
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = nomFichier;
    lien.click();
  };
  // Le PDF s'ouvre dans un onglet, où le lecteur du navigateur imprime (une impression depuis
  // la fenêtre de l'appli imprimerait la page entière, pas le reçu).
  const ouvrirOnglet = () => window.open(url, '_blank', 'noopener');

  return (
    <>
      <Button
        type="button" size={size} variant="ghost" onClick={() => ouvrir(true)}
        aria-label={`Reçu ${numero}, aperçu PDF`} title={`Voir le reçu ${numero} avant de le télécharger`}
        className={cn(
          'group/recu border-primary/20 bg-primary/[0.06] font-semibold text-primary shadow-none',
          'hover:border-primary/40 hover:bg-primary/[0.12] hover:text-primary focus-visible:border-primary',
          'dark:bg-primary/15 dark:hover:bg-primary/25',
          className,
        )}
      >
        <Eye aria-hidden="true" />
        {libelle}
        {size !== 'xs' && (
          <span aria-hidden="true" className="rounded-[4px] bg-primary/15 px-1 py-px text-[0.625rem] leading-none font-bold tracking-wide">PDF</span>
        )}
      </Button>

      <Dialog open={ouvert} onOpenChange={ouvrir}>
        <DialogContent className="flex h-[calc(100dvh-2rem)] flex-col gap-4 overflow-hidden p-0 sm:h-[min(52rem,calc(100dvh-4rem))] sm:max-w-3xl">
          <DialogHeader className="px-5 pt-5 pr-12">
            <DialogTitle>Reçu {numero}</DialogTitle>
            <DialogDescription>Vérifiez le reçu avant de le télécharger ou de l’imprimer.</DialogDescription>
          </DialogHeader>

          <div className="relative min-h-0 flex-1 border-y border-border bg-muted/50">
            {etat === 'attente' && (
              <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
                <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
                Préparation du reçu…
              </div>
            )}
            {etat === 'erreur' && (
              <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-sm">
                <p className="text-destructive">Le reçu {numero} n’a pas pu être préparé.</p>
                <Button variant="outline" size="sm" onClick={preparer}>Réessayer</Button>
              </div>
            )}
            {etat === 'pret' && url && (
              <object data={`${url}#view=FitH`} type="application/pdf" title={`Aperçu du reçu ${numero}`} className="size-full bg-white">
                <div className="flex size-full flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">Le reçu {numero} est prêt.</p>
                  <p>Ce navigateur n’affiche pas les PDF dans la page : ouvrez-le pour le vérifier, ou téléchargez-le.</p>
                  <Button variant="outline" size="sm" onClick={ouvrirOnglet}>Ouvrir le reçu</Button>
                </div>
              </object>
            )}
          </div>

          <DialogFooter className="m-0 flex-row justify-end gap-2 rounded-none border-t-0 bg-transparent px-5 pt-0 pb-5">
            <Button variant="outline" onClick={ouvrirOnglet} disabled={etat !== 'pret'} className="max-sm:flex-1"><Printer aria-hidden="true" /> Imprimer</Button>
            <Button onClick={telecharger} disabled={etat !== 'pret'} className="max-sm:flex-1"><Download aria-hidden="true" /> Télécharger</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
