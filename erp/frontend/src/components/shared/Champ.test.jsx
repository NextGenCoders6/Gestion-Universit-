import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import Champ from './Champ';

function Hote(props) {
  const { register } = useForm();
  return <Champ nom="nom" label="Nom" register={register} {...props} />;
}

describe('Champ', () => {
  it('annonce un champ obligatoire', () => {
    render(<Hote requis />);
    expect(screen.getByLabelText('Nom')).toHaveAttribute('aria-required', 'true');
  });

  it("n'annonce rien pour un champ facultatif", () => {
    render(<Hote />);
    const champ = screen.getByLabelText('Nom');
    expect(champ).not.toHaveAttribute('aria-required');
    expect(champ).not.toHaveAttribute('aria-invalid');
    expect(champ).not.toHaveAttribute('aria-describedby');
  });

  it("relie l'erreur au champ", () => {
    render(<Hote requis erreur="Ce champ est obligatoire." />);
    const champ = screen.getByLabelText('Nom');
    expect(champ).toHaveAttribute('aria-invalid', 'true');
    expect(champ).toHaveAccessibleDescription('Ce champ est obligatoire.');
  });

  it("relie le texte d'aide au champ", () => {
    render(<Hote aide="Tel qu'écrit sur la pièce d'identité." />);
    expect(screen.getByLabelText('Nom')).toHaveAccessibleDescription("Tel qu'écrit sur la pièce d'identité.");
  });

  it("annonce aussi l'erreur d'une liste déroulante", () => {
    render(<Hote type="select" options={[{ valeur: 'F', libelle: 'Féminin' }]} erreur="Choisissez une valeur." />);
    const liste = screen.getByLabelText('Nom');
    expect(liste).toHaveAttribute('aria-invalid', 'true');
    expect(liste).toHaveAccessibleDescription('Choisissez une valeur.');
  });
});
