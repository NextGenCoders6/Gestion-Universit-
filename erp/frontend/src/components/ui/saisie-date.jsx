/**
 * Champ de date, d'heure ou de mois affiché à la française (« 28/11/2026 », « 14:30 », « 11/2026 »)
 * quelle que soit la langue du navigateur. Remplace <Input type="date|time|month"> sans rien changer
 * pour les formulaires :
 *  - un <input> natif caché porte la valeur ISO, le `name`, la ref, `value`/`onChange` : react-hook-form
 *    et les champs contrôlés le lisent et l'écrivent comme avant ;
 *  - un champ texte visible, masqué à la frappe, porte l'`id` (donc le libellé) et les attributs ARIA ;
 *  - le bouton à droite ouvre le sélecteur natif (calendrier, horloge) via showPicker().
 * Écrire la valeur du champ natif (reset du formulaire, filtre remis à zéro) met l'affichage à jour.
 */
import * as React from 'react';
import { CalendarDays, Clock } from '@/components/ui/icons';
import { cn } from '@/lib/utils';
import { FORMATS, depuisIso, isoDirecte, masquer, versIso } from '@/lib/saisieDate';
import { CLASSE_CHAMP } from './classe-champ';

const VALEUR = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

/** Écrit la valeur du champ natif comme le ferait l'utilisateur, pour que React déclenche onChange. */
function ecrireNatif(noeud, valeur) {
  if (!noeud || VALEUR.get.call(noeud) === valeur) return;
  VALEUR.set.call(noeud, valeur);
  noeud.dispatchEvent(new Event('input', { bubbles: true }));
}

const LIBELLES_BOUTON = { date: 'Ouvrir le calendrier', time: 'Choisir l’heure', month: 'Choisir le mois' };

const SaisieDate = React.forwardRef(function SaisieDate({
  type, id, className, name, value, defaultValue, onChange, onBlur, disabled, min, max, step, placeholder,
  required, ...aria
}, ref) {
  const natif = React.useRef(null);
  const [texte, setTexte] = React.useState(() => depuisIso(type, value ?? defaultValue ?? ''));
  const majAffichage = React.useRef(setTexte);
  majAffichage.current = (iso) => setTexte(depuisIso(type, iso));

  // Ref du champ natif : transmise à l'appelant, et sa propriété `value` est surveillée pour que
  // toute écriture venue de l'extérieur (reset, valeur contrôlée) se reflète dans l'affichage.
  const brancher = React.useCallback((noeud) => {
    natif.current = noeud;
    if (typeof ref === 'function') ref(noeud);
    else if (ref) ref.current = noeud;
    if (!noeud || noeud.dataset.surveille) return;
    noeud.dataset.surveille = 'oui';
    const propre = Object.getOwnPropertyDescriptor(noeud, 'value') ?? VALEUR;
    Object.defineProperty(noeud, 'value', {
      configurable: true,
      get() { return propre.get.call(this); },
      set(v) { propre.set.call(this, v); majAffichage.current(propre.get.call(this)); },
    });
    majAffichage.current(noeud.value);
  }, [ref]);

  const saisir = (e) => {
    const brut = e.target.value;
    const iso = isoDirecte(type, brut);
    const affiche = iso !== null ? depuisIso(type, iso) : masquer(type, brut, texte);
    setTexte(affiche);
    ecrireNatif(natif.current, iso ?? versIso(type, affiche) ?? '');
  };

  const ouvrir = () => {
    try { natif.current?.showPicker?.(); } catch { /* sélecteur indisponible : la saisie au clavier reste */ }
  };

  const Icone = type === 'time' ? Clock : CalendarDays;
  const valeurNative = value !== undefined ? { value } : defaultValue !== undefined ? { defaultValue } : {};

  return (
    <div className="relative w-full">
      <input
        {...aria}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        data-slot="input"
        placeholder={placeholder ?? FORMATS[type].masque}
        value={texte}
        onChange={saisir}
        onBlur={(e) => onBlur?.({ ...e, type: 'blur', target: natif.current ?? e.target })}
        disabled={disabled}
        aria-required={aria['aria-required'] ?? (required ? 'true' : undefined)}
        className={cn(CLASSE_CHAMP, className, 'chiffres pr-10')}
      />
      <button type="button" tabIndex={-1} aria-label={LIBELLES_BOUTON[type]} onClick={ouvrir} disabled={disabled}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground disabled:opacity-50">
        <Icone aria-hidden className="size-4" />
      </button>
      <input
        ref={brancher}
        type={type}
        name={name}
        {...valeurNative}
        onChange={onChange}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-px w-full opacity-0"
      />
    </div>
  );
});

export { SaisieDate };
