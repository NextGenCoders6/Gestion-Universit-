/** Tableau des résultats d'une délibération (rang, moyennes d'UE, moyenne, crédits, décision) :
 *  partagé par la page Délibérations et la page Archives (lecture seule). */
import { couleurDecision, note } from '../lib/format';
import { LigneMobile, ListeMobile } from '@/components/shared/ListeMobile';
import { useEcranEtroit } from '@/hooks/useMediaQuery';

export default function TableauDeliberation({ d }) {
  const etroit = useEcranEtroit();
  if (etroit) return (
    <ListeMobile vide="Aucun étudiant inscrit.">
      {d.lignes.map((l) => (
        <LigneMobile key={l.inscription}
          titre={<><span className="chiffres mr-1.5 text-muted-foreground">{l.rang}.</span>{l.nom_complet}</>}
          sousTitre={<>{l.matricule}{l.ecs_non_saisis.length > 0 && `, non saisi : ${l.ecs_non_saisis.join(', ')}`}</>}
          montant={<>{note(l.moyenne)}<span className="block text-xs font-normal text-muted-foreground">{l.credits_valides}/{l.credits_totaux} crédits</span></>}
          details={l.ues.map((u) => {
            const ue = d.ues.find((x) => x.id === u.id);
            return <span key={u.id} title={ue?.libelle} className={`rounded bg-muted px-1.5 py-0.5 ${u.validee ? '' : 'text-destructive'}`}>{ue?.code} <span className="chiffres font-semibold">{note(u.moyenne_ue)}</span></span>;
          })}
          actions={<span className={`rounded px-2 py-0.5 text-xs font-semibold ${couleurDecision(l.decision)}`}>{l.decision}</span>} />
      ))}
    </ListeMobile>
  );
  return (
    <div className="carte overflow-x-auto">
      <table className="w-full min-w-[40rem] text-sm">
        <thead className="bg-muted/50 text-xs font-semibold text-muted-foreground">
          <tr>
            <th className="px-2 py-2">Rang</th>
            <th className="px-3 py-2 text-left">Étudiant</th>
            {d.ues.map((u) => <th key={u.id} className="px-2 py-2" title={u.libelle}>{u.code}</th>)}
            <th className="px-2 py-2">Moyenne</th>
            <th className="px-2 py-2">Crédits</th>
            <th className="px-2 py-2">Décision</th>
          </tr>
        </thead>
        <tbody>
          {d.lignes.length === 0 && (
            <tr><td colSpan={d.ues.length + 5} className="px-3 py-8 text-center text-muted-foreground">Aucun étudiant inscrit.</td></tr>
          )}
          {d.lignes.map((l) => (
            <tr key={l.inscription} className="border-t border-border">
              <td className="px-2 py-1.5 text-center">{l.rang}</td>
              <td className="px-3 py-1.5">
                <div className="font-medium">{l.nom_complet}</div>
                <div className="text-xs text-muted-foreground">
                  {l.matricule}{l.ecs_non_saisis.length > 0 && `, non saisi : ${l.ecs_non_saisis.join(', ')}`}
                </div>
              </td>
              {l.ues.map((u) => (
                <td key={u.id} className={`px-2 py-1.5 text-center ${u.validee ? '' : 'text-destructive'}`}>{note(u.moyenne_ue)}</td>
              ))}
              <td className="px-2 py-1.5 text-center font-semibold">{note(l.moyenne)}</td>
              <td className="px-2 py-1.5 text-center">{l.credits_valides}/{l.credits_totaux}</td>
              <td className="px-2 py-1.5 text-center">
                <span className={`rounded px-2 py-0.5 text-xs font-semibold ${couleurDecision(l.decision)}`}>{l.decision}</span>
                {l.mention !== 'NÉANT' && <div className="text-xs text-muted-foreground">{l.mention}</div>}
                {l.eliminatoire && <div className="text-xs text-destructive">note éliminatoire</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
