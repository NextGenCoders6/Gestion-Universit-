/** Délibération d'une classe pour un semestre : calcul à la volée, enregistrement, Excel et procès-verbal A3. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Printer } from '@/components/ui/icons';
import InviteSelection from '@/components/shared/InviteSelection';
import PageHeader from '@/components/shared/PageHeader';
import { useToast } from '@/hooks/use-toast';
import { confirmer } from '@/lib/confirmer';
import { erreursServeur } from '@/lib/erreurs';
import * as api from '../api';
import Selecteur from '@/components/shared/Selecteur';
import { useClasses, useSelection } from '../hooks';
import TableauDeliberation from '../components/TableauDeliberation';
import { pluriel } from '@/lib/texte';
import { classeTon } from '@/lib/tons';
import useAuthStore from '@/store/authStore';
import SelecteurClasse from '@/components/shared/SelecteurClasse';

export default function Deliberation() {
  const anneeCourante = useAuthStore((state) => state.user?.annee_courante);
  const { toast } = useToast();
  const client = useQueryClient();
  const classes = useClasses();
  const [{ classe, semestre }, choisir] = useSelection(['classe', 'semestre']);
  const classeChoisie = (classes.data ?? []).find((c) => String(c.id) === classe);
  const params = { classe, semestre };
  const resultat = useQuery({
    queryKey: ['scolarite', 'deliberation', classe, semestre],
    queryFn: () => api.deliberation(params),
    enabled: Boolean(classe && semestre),
  });
  const d = resultat.data;

  const enregistrer = useMutation({
    mutationFn: () => api.enregistrerDeliberation({ classe: Number(classe), semestre }),
    onSuccess: (r) => {
      client.setQueryData(['scolarite', 'deliberation', classe, semestre], r);
      toast({ title: 'Délibération enregistrée', description: `${pluriel(r.lignes.length, 'résultat enregistré', 'résultats enregistrés')}.` });
    },
    onError: (e) => toast({ title: 'Enregistrement impossible', description: erreursServeur(e).global, variant: 'destructive' }),
  });

  const rouvrir = useMutation({
    mutationFn: () => api.rouvrirDeliberation(params),
    onSuccess: (r) => {
      client.setQueryData(['scolarite', 'deliberation', classe, semestre], r);
      client.invalidateQueries({ queryKey: ['scolarite', 'saisie'] });
      toast({ title: 'Délibération rouverte', description: 'Les notes du semestre sont de nouveau modifiables.' });
    },
    onError: (e) => toast({ title: 'Réouverture impossible', description: erreursServeur(e).global, variant: 'destructive' }),
  });

  const telecharger = async (chemin, nom) => {
    try { await api.telecharger(chemin, params, nom); } catch (e) {
      toast({ title: 'Téléchargement impossible', description: await api.messageErreurBlob(e), variant: 'destructive' });
    }
  };

  const valider = async () => {
    const ok = await confirmer({
      titre: d?.deliberee ? 'Mettre à jour la délibération ?' : 'Enregistrer la délibération ?',
      description: d?.ecs_non_saisis ? (d.ecs_non_saisis > 1 ? `${pluriel(d.ecs_non_saisis, 'note')} ne sont pas saisies : elles seront ignorées du calcul.` : "1 note n'est pas saisie : elle sera ignorée du calcul.")
        : 'Les résultats deviennent officiels : relevés et espace étudiant les afficheront.',
      libelleConfirmer: 'Enregistrer',
    });
    if (ok) enregistrer.mutate();
  };

  return (
    <div className="space-y-4">
      <PageHeader titre="Délibérations" description="Résultats calculés en direct ; enregistrez-les pour les rendre officiels.">
        {d && (
          <>
            <Button variant="outline" onClick={() => telecharger('/scolarite/deliberation/excel/', `deliberation-${semestre}.xlsx`)}>
              <FileSpreadsheet /> Excel
            </Button>
            <Button variant="outline" onClick={() => telecharger('/scolarite/matrice-a3.pdf', `pv-${semestre}.pdf`)}>
              <Printer /> Procès-verbal A3
            </Button>
            {d.deliberee ? (
              <Button variant="outline" disabled={rouvrir.isPending || d.archivee} onClick={async () => {
                if (await confirmer({ titre: 'Rouvrir la délibération ?', destructif: true, libelleConfirmer: 'Rouvrir',
                  description: 'Les résultats enregistrés sont retirés (relevés et espace étudiant) jusqu’à la prochaine délibération.' })) rouvrir.mutate();
              }}>Rouvrir la délibération</Button>
            ) : (
              <Button onClick={valider} disabled={enregistrer.isPending || d.archivee || !d.lignes.length}>
                <CheckCircle2 /> Enregistrer la délibération
              </Button>
            )}
          </>
        )}
      </PageHeader>
      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <SelecteurClasse id="classe" valeur={classe} classes={classes.data} anneeCourante={anneeCourante}
          onChange={(v) => choisir({ classe: v, semestre: '' })} />
        <Selecteur id="semestre" label="Semestre" valeur={semestre}
          options={(classeChoisie?.semestres ?? []).map((s) => ({ valeur: s, libelle: s }))}
          onChange={(v) => choisir({ semestre: v })} />
      </div>
      {!(classe && semestre) && (
        <InviteSelection icone={FileSpreadsheet} titre={classe ? 'Choisissez le semestre' : 'Choisissez une classe, puis le semestre'}>
          Les résultats se calculent en direct à partir des notes saisies ; vous pourrez ensuite les enregistrer, les exporter en Excel ou imprimer le procès-verbal.
        </InviteSelection>
      )}
      {resultat.isLoading && <p className="text-sm text-muted-foreground">Calcul en cours…</p>}
      {resultat.isError && <p className="text-sm text-destructive">{erreursServeur(resultat.error).global}</p>}
      {d && (
        <>
          <div className="flex flex-wrap gap-2 text-sm">
            {d.deliberee
              ? <span className="rounded-md bg-primary/10 px-2 py-1 text-primary">Délibérée le {new Date(d.delibere_le).toLocaleString('fr-FR')}</span>
              : <span className="rounded-md bg-muted px-2 py-1 text-muted-foreground">Pas encore délibérée</span>}
            {d.ecs_non_saisis > 0 && (
              <span role="alert" className={`flex items-center gap-1 rounded-md px-2 py-1 ${classeTon('ambre')}`}>
                <AlertTriangle className="size-4" /> {d.ecs_non_saisis} notes non saisies : ignorées du calcul (pas comptées 0).
              </span>
            )}
          </div>
          <TableauDeliberation d={d} />
        </>
      )}
    </div>
  );
}
