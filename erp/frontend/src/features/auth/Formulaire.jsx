// Éléments communs des pages publiques du compte (activation, mot de passe oublié,
// nouveau mot de passe) : même charte que la page de connexion.
import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from '@/components/ui/icons';
import { SaisieDate } from '@/components/ui/saisie-date';
import logoUccb from '@/assets/marque/logo-uccb.svg';

const CHAMP = 'w-full h-[46px] box-border rounded-lg border border-input px-3.5 text-[16px] text-foreground bg-card '
  + 'outline-none focus:border-2 focus:border-primary focus:ring-4 focus:ring-primary/20 transition';

// forwardRef : react-hook-form a besoin de la ref de l'input pour lire sa valeur.
export const Ligne = forwardRef(function Ligne({ id, label, type = 'text', erreur, aide, ...props }, ref) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-foreground">{label}</label>
      {type === 'date'
        ? <SaisieDate id={id} ref={ref} type="date" className={CHAMP} aria-invalid={erreur ? 'true' : undefined} {...props} />
        : <input id={id} ref={ref} type={type} className={CHAMP} aria-invalid={erreur ? 'true' : undefined} {...props} />}
      {aide && !erreur && <p className="mt-1 text-xs text-muted-foreground">{aide}</p>}
      {erreur && <p className="mt-1 text-xs font-medium text-destructive">{erreur}</p>}
    </div>
  );
});

export function CadrePublic({ titre, sousTitre, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-[460px] rounded-2xl border border-border bg-card p-7 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <img src={logoUccb} alt="" className="size-12" />
          <div>
            <h1 className="text-xl font-semibold text-foreground">{titre}</h1>
            <p className="text-sm text-muted-foreground">{sousTitre}</p>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}

export function Alerte({ children }) {
  return (
    <div role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm font-medium text-destructive">
      {children}
    </div>
  );
}

export function BoutonEnvoi({ envoi, children }) {
  return (
    <button type="submit" disabled={envoi}
      className="flex h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-60">
      {envoi && <Loader2 className="size-4 animate-spin" />} {children}
    </button>
  );
}

export function LienRetour({ to = '/login', children = 'Retour à la connexion' }) {
  return (
    <p className="text-center text-sm">
      <Link to={to} className="inline-flex min-h-6 items-center font-semibold text-primary underline underline-offset-4">{children}</Link>
    </p>
  );
}
