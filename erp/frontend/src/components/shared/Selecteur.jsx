/** Liste déroulante de sélection (classe, EC, semestre…) partagée par les écrans de la Scolarité. */
import { Label } from '@/components/ui/label';
import ListeDeroulante from '@/components/shared/ListeDeroulante';
import OptionsGroupees from '@/components/shared/OptionsGroupees';

export default function Selecteur({ id, label, valeur, onChange, options, vide = 'Choisir…', className = '' }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label htmlFor={id}>{label}</Label>
      <ListeDeroulante id={id} value={valeur} onChange={(e) => onChange(e.target.value)}>
        <option value="">{vide}</option>
        <OptionsGroupees options={options} />
      </ListeDeroulante>
    </div>
  );
}
