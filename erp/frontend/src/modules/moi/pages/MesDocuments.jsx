/**
 * Supports de cours de l'enseignant. Dépôt en trois temps : la classe (une puce par classe où
 * l'enseignant intervient), puis le cours parmi ceux qu'il y dispense, puis titre, type et fichier.
 * Sous le formulaire, les documents déjà déposés, filtrables.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Check, Download, Upload, X } from '@/components/ui/icons';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import DataTable from '@/components/shared/DataTable';
import ErreurFormulaire from '@/components/shared/ErreurFormulaire';
import PageHeader from '@/components/shared/PageHeader';
import { useToast } from '@/hooks/use-toast';
import { erreursServeur } from '@/lib/erreurs';
import * as api from '../api';
import BarreFiltres from '@/components/shared/BarreFiltres';
import ChampRecherche from '@/components/shared/ChampRecherche';
import Selecteur from '@/components/shared/Selecteur';
import { useFiltres } from '@/hooks/useFiltres';
import { useNomsFilieres } from '@/hooks/useNomsFilieres';
import { contient, egal, optionsDistinctes } from '@/lib/filtrer';
import SelecteurClasse from '@/components/shared/SelecteurClasse';
import { classesDepuisLibelles } from '@/lib/classe';
import { pluriel } from '@/lib/texte';
import { cn } from '@/lib/utils';

const TYPES = { cours: 'Cours', td: 'TD', tp: 'TP', autre: 'Autre' };
const FORMATS = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt';
const FILTRES_DOCUMENTS = { q: '', type: '', ec: '', classe: '' };
const VIDE = { classe: '', affectation: '', titre: '', type_doc: 'cours', fichier: null };
const parNom = (a, b) => a.localeCompare(b, 'fr', { numeric: true });

const taille = (octets) => (octets >= 1024 * 1024
  ? `${(octets / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
  : `${Math.max(1, Math.round(octets / 1024))} Ko`);

/** Bouton d'un choix unique (classe, type) : puce cochée ou non. */
function Puce({ actif, onClick, children, disabled, className }) {
  return (
    <button type="button" role="radio" aria-checked={actif} onClick={onClick} disabled={disabled}
      className={cn('min-h-10 rounded-lg border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed',
        actif ? 'border-primary/40 bg-primary/10 font-medium text-primary' : 'border-border bg-card text-foreground hover:border-foreground/30',
        className)}>
      {children}
    </button>
  );
}

function Etape({ numero, titre, children, inactive }) {
  return (
    <section aria-label={titre} className={cn('space-y-2.5', inactive && 'opacity-60')}>
      <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
        <span aria-hidden="true" className="chiffres flex size-6 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{numero}</span>
        {titre}
      </h2>
      {children}
    </section>
  );
}

export default function MesDocuments() {
  const client = useQueryClient();
  const { toast } = useToast();
  const { nomClasse } = useNomsFilieres();
  const documents = useQuery({ queryKey: ['moi', 'documents'], queryFn: api.mesDocuments });
  const affectations = useQuery({ queryKey: ['moi', 'enseignements'], queryFn: api.mesEnseignements });
  const filtres = useFiltres(FILTRES_DOCUMENTS);
  const { q, type, ec, classe } = filtres.valeurs;
  const documentsFiltres = (documents.data ?? []).filter((d) => contient(q, d.titre)
    && egal(type, d.type_doc) && egal(ec, d.ec_code) && egal(classe, d.classe_libelle));
  const [saisie, setSaisie] = useState(VIDE);
  const [erreur, setErreur] = useState(null);
  const [survol, setSurvol] = useState(false);

  // Classes où l'enseignant intervient, avec les cours qu'il y dispense.
  const lignes = affectations.data ?? [];
  const classes = [...lignes.reduce((m, a) => m.set(a.classe_libelle, [...(m.get(a.classe_libelle) ?? []), a]), new Map())]
    .map(([libelle, cours]) => ({
      libelle, nom: nomClasse(libelle),
      cours: [...cours].sort((a, b) => parNom(a.ec_libelle || a.ec_code, b.ec_libelle || b.ec_code)),
    }))
    .sort((a, b) => parNom(a.nom, b.nom));
  const classeChoisie = classes.find((c) => c.libelle === saisie.classe);
  const choisirClasse = (c) => setSaisie({
    ...saisie, classe: c.libelle,
    // Un seul cours dans cette classe : il est choisi d'office.
    affectation: c.cours.length === 1 ? String(c.cours[0].id) : '',
  });

  const deposer = useMutation({
    mutationFn: () => {
      const a = lignes.find((x) => String(x.id) === saisie.affectation);
      const fd = new FormData();
      fd.append('titre', saisie.titre);
      fd.append('type_doc', saisie.type_doc);
      fd.append('ec', a.ec);
      fd.append('classe', a.classe);
      fd.append('fichier', saisie.fichier);
      return api.deposerDocument(fd);
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['moi', 'documents'] });
      toast({ title: 'Document déposé' });
      // Classe et cours gardés : plusieurs supports se déposent souvent à la suite.
      setSaisie({ ...VIDE, classe: saisie.classe, affectation: saisie.affectation });
      setErreur(null);
    },
    onError: (e) => { const { champs, global } = erreursServeur(e); setErreur(Object.values(champs)[0] ?? global); },
  });

  const coursChoisi = Boolean(saisie.affectation);
  const complet = coursChoisi && saisie.titre.trim() && saisie.fichier;
  const manque = !classeChoisie ? 'Choisissez une classe.' : !coursChoisi ? 'Choisissez le cours.'
    : !saisie.titre.trim() ? 'Donnez un titre au document.' : !saisie.fichier ? 'Ajoutez le fichier.' : null;

  return (
    <div className="space-y-4">
      <PageHeader titre="Supports de cours" description="Déposez vos supports (PDF, Word, Excel, PowerPoint, texte) pour les classes où vous enseignez." />

      <form className="carte space-y-6 p-5" aria-label="Déposer un support"
        onSubmit={(e) => { e.preventDefault(); if (complet) deposer.mutate(); }}>
        <Etape numero="1" titre="Classe">
          {affectations.isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}
          {affectations.isSuccess && classes.length === 0 && (
            <p className="text-sm text-muted-foreground">Aucun cours ne vous est affecté cette année.</p>
          )}
          <div role="radiogroup" aria-label="Classe" className="flex flex-wrap gap-2">
            {classes.map((c) => {
              const actif = c.libelle === saisie.classe;
              return (
                <Puce key={c.libelle} actif={actif} onClick={() => choisirClasse(c)}>
                  {c.nom}
                  <span className={cn('ml-2 text-xs font-normal', actif ? 'text-primary/80' : 'text-muted-foreground')}>{pluriel(c.cours.length, 'cours', 'cours')}</span>
                </Puce>
              );
            })}
          </div>
        </Etape>

        <Etape numero="2" titre={classeChoisie ? `Cours dispensés en ${classeChoisie.nom}` : 'Cours'} inactive={!classeChoisie}>
          {!classeChoisie ? (
            <p className="text-sm text-muted-foreground">Choisissez d’abord une classe.</p>
          ) : (
            <div role="radiogroup" aria-label="Cours" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {classeChoisie.cours.map((a) => {
                const actif = String(a.id) === saisie.affectation;
                return (
                  <button key={a.id} type="button" role="radio" aria-checked={actif}
                    onClick={() => setSaisie({ ...saisie, affectation: String(a.id) })}
                    className={cn('flex items-start gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      actif ? 'border-primary/40 bg-primary/10' : 'border-border bg-card hover:border-foreground/30')}>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-sm', actif ? 'font-semibold text-primary' : 'font-medium text-foreground')}>{a.ec_libelle || a.ec_code}</span>
                      <span className="block text-xs text-muted-foreground">{a.ec_code}{a.type_seance ? `, ${a.type_seance}` : ''}</span>
                    </span>
                    {actif && <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />}
                  </button>
                );
              })}
            </div>
          )}
        </Etape>

        <Etape numero="3" titre="Document" inactive={!coursChoisi}>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="doc-titre">Titre</Label>
              <Input id="doc-titre" value={saisie.titre} disabled={!coursChoisi} placeholder="Ex. Chapitre 3, probabilités conditionnelles"
                onChange={(e) => setSaisie({ ...saisie, titre: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium leading-none">Type</p>
              <div role="radiogroup" aria-label="Type" className="grid grid-cols-4 gap-2">
                {Object.entries(TYPES).map(([v, l]) => (
                  <Puce key={v} actif={saisie.type_doc === v} disabled={!coursChoisi}
                    onClick={() => setSaisie({ ...saisie, type_doc: v })}>{l}</Puce>
                ))}
              </div>
            </div>
            <div className="md:col-span-2">
              {saisie.fichier ? (
                <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{saisie.fichier.name}</span>
                    <span className="block text-xs text-muted-foreground">{taille(saisie.fichier.size)}</span>
                  </span>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSaisie({ ...saisie, fichier: null })}>
                    <X className="size-4" /> Retirer
                  </Button>
                </div>
              ) : (
                <label htmlFor="doc-fichier"
                  onDragOver={(e) => { e.preventDefault(); if (coursChoisi) setSurvol(true); }}
                  onDragLeave={() => setSurvol(false)}
                  onDrop={(e) => {
                    e.preventDefault(); setSurvol(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f && coursChoisi) setSaisie({ ...saisie, fichier: f });
                  }}
                  className={cn('flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center transition-colors',
                    coursChoisi ? 'cursor-pointer hover:border-primary/50 hover:bg-primary/5' : 'cursor-not-allowed',
                    survol ? 'border-primary bg-primary/5' : 'border-border')}>
                  <Upload aria-hidden="true" className="size-5 text-muted-foreground" />
                  <span className="text-sm font-medium text-foreground">Choisir un fichier <span className="font-normal text-muted-foreground">ou le glisser ici</span></span>
                  <span className="text-xs text-muted-foreground">PDF, Word, Excel, PowerPoint ou texte</span>
                  <input id="doc-fichier" type="file" accept={FORMATS} disabled={!coursChoisi} className="sr-only"
                    onChange={(e) => setSaisie({ ...saisie, fichier: e.target.files?.[0] ?? null })} />
                </label>
              )}
            </div>
          </div>
        </Etape>

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <Button type="submit" disabled={!complet || deposer.isPending}><Upload className="size-4" /> Déposer</Button>
          {manque && <p className="text-sm text-muted-foreground">{manque}</p>}
          <ErreurFormulaire message={erreur} />
        </div>
      </form>

      {(documents.data?.length ?? 0) > 0 && (
        <BarreFiltres actifs={filtres.actifs} nombre={documentsFiltres.length} total={documents.data.length} onEffacer={filtres.effacer} mot="document">
          <ChampRecherche id="recherche-document" placeholder="Titre" valeur={filtres.valeurs.q} onChange={filtres.changer('q')} />
          <Selecteur id="filtre-type-doc" label="Type" vide="Tous" valeur={filtres.valeurs.type} onChange={filtres.changer('type')}
            options={optionsDistinctes(documents.data, (d) => d.type_doc, (t) => TYPES[t] ?? t)} />
          <Selecteur id="filtre-ec-doc" label="EC" vide="Tous" valeur={filtres.valeurs.ec} onChange={filtres.changer('ec')}
            options={optionsDistinctes(documents.data, (d) => d.ec_code)} />
          <SelecteurClasse id="filtre-classe-doc" optionToutes="Toutes les classes" valeur={filtres.valeurs.classe} onChange={filtres.changer('classe')}
            classes={classesDepuisLibelles((documents.data ?? []).map((d) => d.classe_libelle))} />
        </BarreFiltres>
      )}
      <DataTable
        columns={[
          { key: 'titre', label: 'Titre' },
          { key: 'type_doc', label: 'Type', render: (d) => TYPES[d.type_doc] },
          { key: 'ec_code', label: 'EC' },
          { key: 'classe_libelle', label: 'Classe', render: (d) => nomClasse(d.classe_libelle) },
          { key: 'created_at', label: 'Déposé le', render: (d) => new Date(d.created_at).toLocaleDateString('fr-FR') },
        ]}
        data={documentsFiltres}
        isLoading={documents.isLoading}
        isError={documents.isError}
        actionsSupplementaires={[{ libelle: 'Télécharger', icone: Download, onClick: (d) => api.telechargerDocument(d) }]}
        emptyMessage={filtres.actifs ? 'Aucun document ne correspond aux filtres.' : 'Aucun document déposé.'}
      />
    </div>
  );
}
