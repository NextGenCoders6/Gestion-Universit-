/**
 * Archives de la Scolarité : les années archivées, en lecture seule. On choisit l'année, la classe
 * et le semestre, puis on consulte les résultats délibérés et on peut les exporter (Excel, procès-verbal A3).
 * Les écrans de travail (saisie, délibérations, promotion, étudiants) ne montrent que l'année en cours.
 */
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Archive, FileSpreadsheet, Printer } from '@/components/ui/icons';
import InviteSelection from '@/components/shared/InviteSelection';
import PageHeader from '@/components/shared/PageHeader';
import Selecteur from '@/components/shared/Selecteur';
import SelecteurClasse from '@/components/shared/SelecteurClasse';
import { useToast } from '@/hooks/use-toast';
import { erreursServeur } from '@/lib/erreurs';
import { cn } from '@/lib/utils';
import * as api from '../api';
import TableauDeliberation from '../components/TableauDeliberation';
import { useClasses, useSelection } from '../hooks';

export default function Archives() {
  const { toast } = useToast();
  const classes = useClasses();
  const [{ annee, classe, semestre }, choisir] = useSelection(['annee', 'classe', 'semestre']);
  const archivees = (classes.data ?? []).filter((c) => c.archivee);
  // Années archivées, de la plus récente à la plus ancienne ; la plus récente est ouverte par défaut.
  const annees = [...new Set(archivees.map((c) => c.annee_libelle))].sort((a, b) => b.localeCompare(a));
  const anneeAffichee = annee || annees[0] || '';
  const classeChoisie = archivees.find((c) => String(c.id) === classe);
  const params = { classe, semestre };
  const resultat = useQuery({
    queryKey: ['scolarite', 'deliberation', classe, semestre],
    queryFn: () => api.deliberation(params),
    enabled: Boolean(classe && semestre),
  });
  const d = resultat.data;

  const telecharger = async (chemin, nom) => {
    try { await api.telecharger(chemin, params, nom); } catch (e) {
      toast({ title: 'Téléchargement impossible', description: await api.messageErreurBlob(e), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader titre="Archives" description="Les années archivées, en lecture seule : résultats délibérés de chaque classe et procès-verbaux.">
        {d && (
          <>
            <Button variant="outline" onClick={() => telecharger('/scolarite/deliberation/excel/', `deliberation-${anneeAffichee}-${semestre}.xlsx`)}>
              <FileSpreadsheet /> Excel
            </Button>
            <Button variant="outline" onClick={() => telecharger('/scolarite/matrice-a3.pdf', `pv-${anneeAffichee}-${semestre}.pdf`)}>
              <Printer /> Procès-verbal A3
            </Button>
          </>
        )}
      </PageHeader>

      {classes.isSuccess && annees.length === 0 ? (
        <InviteSelection icone={Archive} titre="Aucune année archivée">
          Une année apparaît ici une fois archivée dans Paramètres › Référentiel.
        </InviteSelection>
      ) : (
        <>
          {annees.length > 0 && (
            <div role="radiogroup" aria-label="Année" className="flex flex-wrap gap-1 border-b border-border">
              {annees.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={a === anneeAffichee}
                  onClick={() => choisir({ annee: a, classe: '', semestre: '' })}
                  className={cn('chiffres -mb-px min-h-10 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    a === anneeAffichee ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                  {a}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
            <SelecteurClasse id="archives-classe" valeur={classe} classes={archivees} annee={anneeAffichee}
              onChange={(v) => choisir({ annee: anneeAffichee, classe: v, semestre: '' })} />
            <Selecteur id="archives-semestre" label="Semestre" valeur={semestre}
              options={(classeChoisie?.semestres ?? []).map((s) => ({ valeur: s, libelle: s }))}
              onChange={(v) => choisir({ semestre: v })} />
          </div>
          {!(classe && semestre) && (
            <InviteSelection icone={Archive} titre={classe ? 'Choisissez le semestre' : 'Choisissez une classe, puis le semestre'}>
              Les résultats affichés sont ceux enregistrés à la délibération ; ils ne sont plus modifiables.
            </InviteSelection>
          )}
          {resultat.isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}
          {resultat.isError && <p role="alert" className="text-sm text-destructive">{erreursServeur(resultat.error).global}</p>}
          {d && (
            <>
              <p className="text-sm text-muted-foreground">
                {d.deliberee ? `Délibérée le ${new Date(d.delibere_le).toLocaleDateString('fr-FR')}.` : 'Ce semestre n’a pas été délibéré.'}
              </p>
              <TableauDeliberation d={d} />
            </>
          )}
        </>
      )}
    </div>
  );
}
