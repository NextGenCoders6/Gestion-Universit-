import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import ListeDeroulante from '@/components/shared/ListeDeroulante';

const CLASSE_TEXTAREA =
  'flex w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none transition-colors ' +
  'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50';

/**
 * Un champ de formulaire : libellé, contrôle, erreur sous le champ.
 * type : 'text' | 'email' | 'password' | 'number' | 'date' | 'textarea' | 'select' | 'checkbox'
 * options (select) : [{ valeur, libelle }]
 * `register` vient de react-hook-form.
 */
export default function Champ({ nom, label, type = 'text', options = [], register, erreur, requis, vide = '—', aide }) {
  const id = useId();
  const idMessage = `${id}-message`;
  const message = erreur || aide;
  // Attributs lus par les lecteurs d'écran : champ requis, en erreur, et texte d'aide ou d'erreur associé.
  const enregistrement = {
    ...register(nom, requis ? { required: 'Ce champ est obligatoire.' } : {}),
    'aria-required': requis ? 'true' : undefined,
    'aria-invalid': erreur ? 'true' : undefined,
    'aria-describedby': message ? idMessage : undefined,
  };

  let controle;
  if (type === 'select') {
    controle = (
      <ListeDeroulante id={id} {...enregistrement}>
        <option value="">{vide}</option>
        {options.map((o) => <option key={o.valeur} value={o.valeur}>{o.libelle}</option>)}
      </ListeDeroulante>
    );
  } else if (type === 'textarea') {
    controle = <textarea id={id} rows={3} className={CLASSE_TEXTAREA} {...enregistrement} />;
  } else if (type === 'checkbox') {
    controle = <input id={id} type="checkbox" className="size-4 accent-primary" {...enregistrement} />;
  } else {
    controle = <Input id={id} type={type} className="h-10" {...enregistrement} />;
  }

  return (
    <div data-champ={nom} className={cn('space-y-1.5', type === 'checkbox' && 'flex items-center gap-2 space-y-0')}>
      <div className="flex items-center gap-1">
        <Label htmlFor={id}>{label}</Label>
        {requis && <span aria-hidden="true" className="text-sm text-destructive">*</span>}
      </div>
      {controle}
      {aide && !erreur && <p id={idMessage} className="text-xs text-muted-foreground">{aide}</p>}
      {erreur && <p id={idMessage} className="text-xs font-medium text-destructive">{erreur}</p>}
    </div>
  );
}
