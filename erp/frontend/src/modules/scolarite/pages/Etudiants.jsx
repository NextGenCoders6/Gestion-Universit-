/** Liste des étudiants du périmètre : recherche, filtre par classe, ajout avec inscription. */
import { useEffect, useState } from 'react';
import { useValeurDifferee } from '@/hooks/useValeurDifferee';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Eye, Plus } from '@/components/ui/icons';
import DataTable from '@/components/shared/DataTable';
import PageHeader from '@/components/shared/PageHeader';
import * as api from '../api';
import NouvelEtudiantDialog from '../components/NouvelEtudiantDialog';
import Selecteur from '@/components/shared/Selecteur';
import { useClasses, useEstSecretariat, useSelection } from '../hooks';
import { STATUTS_ETUDIANT } from '../lib/format';
import { CellulePersonne } from '@/components/shared/AvatarInitiales';
import Pastille from '@/components/shared/Pastille';
import { pluriel } from '@/lib/texte';
import ChampRecherche from '@/components/shared/ChampRecherche';
import { classeCourte } from '@/lib/classe';
import useAuthStore from '@/store/authStore';
import SelecteurClasse from '@/components/shared/SelecteurClasse';

const libelleStatut = (s) => STATUTS_ETUDIANT.find((x) => x.valeur === s)?.libelle ?? s;

export default function Etudiants() {
  const anneeCourante = useAuthStore((state) => state.user?.annee_courante);
  const navigate = useNavigate();
  const secretariat = useEstSecretariat();
  const classes = useClasses();
  const [{ q, classe, page }, choisir] = useSelection(['q', 'classe', 'page']);
  const [recherche, setRecherche] = useState(q);

  // Recherche pendant la frappe, 300 ms après la dernière touche ; Entrée reste immédiat.
  const rechercheDifferee = useValeurDifferee(recherche.trim());
  useEffect(() => {
    if (rechercheDifferee !== q) choisir({ q: rechercheDifferee, page: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seule la saisie différée déclenche la recherche
  }, [rechercheDifferee]);
  const [creation, setCreation] = useState(false);
  const params = { q: q || undefined, classe: classe || undefined, page: page || 1 };
  const liste = useQuery({ queryKey: ['scolarite', 'etudiants', params], queryFn: () => api.listerEtudiants(params),
    placeholderData: keepPreviousData });
  const numero = Number(page || 1);
  const pages = Math.max(1, Math.ceil((liste.data?.count ?? 0) / 20));

  const colonnes = [
    { key: 'nom_complet', label: 'Étudiant', render: (e) => <CellulePersonne nom={e.nom_complet} secondaire={e.matricule} photo={e.photo} /> },
    { key: 'classe', label: 'Classe', render: (e) => classeCourte(e.inscription_courante?.classe_libelle) ?? '—' },
    { key: 'statut', label: 'Statut', render: (e) => (
      <Pastille ton={{ actif: 'vert', diplome: 'bleu' }[e.statut] ?? 'gris'}>{libelleStatut(e.statut)}</Pastille>) },
    { key: 'compte', label: 'Compte', render: (e) => (
      <Pastille ton={e.a_un_compte ? 'vert' : 'gris'} point={false}>{e.a_un_compte ? 'Activé' : 'Non activé'}</Pastille>) },
  ];

  return (
    <div className="space-y-4">
      <PageHeader titre="Étudiants" description={`${pluriel(liste.data?.count ?? 0, 'étudiant')} dans votre périmètre.`}>
        {secretariat && <Button onClick={() => setCreation(true)}><Plus /> Nouvel étudiant</Button>}
      </PageHeader>
      <div className="grid gap-3 sm:grid-cols-[1fr_280px] lg:max-w-3xl">
        <ChampRecherche id="recherche" placeholder="Nom, prénom ou matricule" valeur={recherche} onChange={setRecherche}
          onValider={() => choisir({ q: recherche.trim(), page: '' })} />
        <SelecteurClasse id="filtre-classe" optionToutes="Toutes les classes" valeur={classe}
          classes={classes.data} anneeCourante={anneeCourante} onChange={(v) => choisir({ classe: v, page: '' })} />
      </div>
      <DataTable columns={colonnes} data={liste.data?.results ?? []} isLoading={liste.isLoading} isError={liste.isError}
        emptyMessage="Aucun étudiant ne correspond." libelleLigne={(e) => e.nom_complet}
        actionsSupplementaires={[{ libelle: 'Ouvrir la fiche', icone: Eye, onClick: (e) => navigate(`${e.id}`) }]} actionsEnMenu />
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Button variant="outline" size="sm" disabled={numero <= 1} onClick={() => choisir({ page: String(numero - 1) })}>
            <ChevronLeft /> Précédente
          </Button>
          <span>Page {numero} / {pages}</span>
          <Button variant="outline" size="sm" disabled={numero >= pages} onClick={() => choisir({ page: String(numero + 1) })}>
            Suivante <ChevronRight />
          </Button>
        </div>
      )}
      {creation && <NouvelEtudiantDialog onFermer={() => setCreation(false)} onCree={(e) => navigate(`${e.id}`)} />}
    </div>
  );
}
