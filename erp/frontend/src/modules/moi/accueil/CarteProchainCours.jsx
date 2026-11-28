/** Carte « Prochain cours » de l'accueil étudiant, sur le vert profond de la barre latérale :
 *  l'élément constitutif, l'horaire, l'enseignant et une échéance lisible (« En cours », « Dans 25 min »…). */
import { Link } from 'react-router-dom';
import { debutFin, echeance } from './calculs';

const heure = (date) => date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export default function CarteProchainCours({ seance, maintenant }) {
  if (!seance) return null;
  const { debut, fin } = debutFin(seance);
  return (
    <Link to="/moi/planning"
      className="flex flex-col gap-3 rounded-2xl bg-sidebar p-5 text-sidebar-foreground shadow-card transition-shadow hover:shadow-card-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
      <span className="flex items-center justify-between gap-3 text-[13px] text-sidebar-muted">
        Prochain cours
        <span className="rounded-full bg-uccb-or px-2.5 py-0.5 text-xs font-bold text-sidebar">{echeance(debut, fin, maintenant)}</span>
      </span>
      <span className="text-xl font-semibold leading-snug tracking-tight">{seance.ec_libelle}</span>
      <span className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-sidebar-muted">
        <span className="chiffres">{heure(debut)} – {heure(fin)}</span>
        <span>{seance.ec_code}</span>
        {seance.enseignant_nom && <span>{seance.enseignant_nom}</span>}
      </span>
    </Link>
  );
}
