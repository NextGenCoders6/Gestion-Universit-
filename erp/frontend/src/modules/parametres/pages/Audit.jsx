import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import DataTable from '@/components/shared/DataTable';
import PageHeader from '@/components/shared/PageHeader';
import * as api from '../api';
import ListeDeroulante from '@/components/shared/ListeDeroulante';

const MODULES = [
  ['', 'Tous les modules'], ['parametres', 'Paramètres'], ['scolarite', 'Scolarité'], ['edt', 'Emploi du temps'],
  ['rh', 'Ressources humaines'], ['finance', 'Finance'], ['logistique', 'Logistique'],
];
const LIBELLE_MODULE = Object.fromEntries(MODULES.filter(([v]) => v));
// « annulation_paiement_paie » → « Annulation paiement paie » : lisible sans connaître les codes internes.
const libelleAction = (code) => {
  const t = String(code ?? '').replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const FMT_DATE = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function Audit() {
  const [module, setModule] = useState('');
  const [page, setPage] = useState(1);
  const requete = useQuery({
    queryKey: ['parametres', 'audit', module, page],
    queryFn: () => api.listerAudit({ module: module || undefined, page }),
    placeholderData: keepPreviousData,
  });
  const total = requete.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-4">
      <PageHeader titre="Journal d’audit" description="Actions sensibles de tous les modules, les plus récentes d’abord.">
        <div className="flex items-center gap-2">
          <Label htmlFor="filtre-module">Module</Label>
          <ListeDeroulante
            id="filtre-module" className="min-w-48"
            value={module}
            onChange={(e) => { setModule(e.target.value); setPage(1); }}
          >
            {MODULES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </ListeDeroulante>
        </div>
      </PageHeader>
      <DataTable
        columns={[
          { key: 'date', label: 'Date', render: (e) => <span className="chiffres whitespace-nowrap">{FMT_DATE.format(new Date(e.date))}</span> },
          { key: 'utilisateur', label: 'Utilisateur' },
          { key: 'module', label: 'Module', render: (e) => LIBELLE_MODULE[e.module] ?? e.module },
          { key: 'action', label: 'Action', render: (e) => <span title={e.action}>{libelleAction(e.action)}</span> },
          { key: 'description', label: 'Détail' },
          { key: 'adresse_ip', label: 'Adresse IP', render: (e) => <span className="chiffres text-muted-foreground">{e.adresse_ip}</span> },
        ]}
        data={requete.data?.results ?? []}
        isLoading={requete.isLoading}
        isError={requete.isError}
        emptyMessage="Aucune entrée."
      />
      <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
        <span>Page {page} / {pages}</span>
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Précédente</Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Suivante</Button>
      </div>
    </div>
  );
}
