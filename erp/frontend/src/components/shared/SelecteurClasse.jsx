/**
 * Choix d'une classe, le même dans toute l'application.
 *
 * Un bouton (« Toutes les classes », « L2 INFO ») ouvre le panneau « Filtrer par classe » :
 * recherche d'une filière, faculté, niveau d'études en boutons (Tous, L1, L2, L3…),
 * puis filière en grille, rangée par faculté.
 * Le choix se prépare dans le panneau et s'applique par « Afficher les résultats » (ou « Valider »
 * dans un formulaire) ; « Réinitialiser » revient à toutes les classes.
 *
 * Les filières (L2 et au-delà) sont écrites en entier (« Informatique », « Mathématiques ») ; les portails
 * de L1 gardent leur sigle (BCG, MIP, ECO…), plus parlant que leur nom long.
 *
 * Une seule année à la fois : l'année en cours par défaut (`annee` pour en montrer une autre, comme
 * la page Archives). Les classes de l'année suivante et des années archivées n'y figurent pas.
 */
import { useId, useMemo, useState } from 'react';
import { ChevronDown } from '@/components/ui/icons';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useNomsFilieres } from '@/hooks/useNomsFilieres';
import { classeCourte } from '@/lib/classe';
import { pluriel } from '@/lib/texte';
import { cn } from '@/lib/utils';

const SUFFIXE_ANNEE = /\s+—\s+(\d{4}-\d{4})$/;
const sansAccents = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const parNom = (a, b) => a.localeCompare(b, 'fr', { numeric: true });
/** « Faculté des Sciences et Techniques » → « Sciences et Techniques » : le mot « Faculté » répété n'apprend rien. */
const nomCourtFaculte = (nom) => String(nom ?? '').replace(/^Facult[ée]\s+(des?\s+|d['’]\s*)?/i, '').replace(/^./, (l) => l.toUpperCase());

/** Classe → élément : nom court, année, niveau (L1…), filière (le reste du nom). */
function element(c, valeurDe, faculteDe) {
  const court = classeCourte(c.libelle);
  const annee = c.annee_libelle ?? String(c.libelle ?? '').match(SUFFIXE_ANNEE)?.[1] ?? null;
  const niveau = c.niveau ?? (court.match(/^([A-Z]\d)\b/)?.[1] ?? 'Autres');
  const filiere = court.startsWith(`${niveau} `) ? court.slice(niveau.length + 1) : court;
  // Faculté fournie par l'API, sinon retrouvée dans le référentiel (classes bâties sur leur seul libellé).
  const deduite = c.faculte_code ? null : faculteDe?.(niveau, filiere);
  const faculte = c.faculte_code ?? deduite?.code ?? '';
  const nomFac = c.faculte_nom ?? deduite?.nom;
  return { valeur: valeurDe(c), court, annee, niveau, filiere, faculte, nomFaculte: nomFac ? nomCourtFaculte(nomFac) : faculte,
    archivee: Boolean(c.archivee) };
}

function Puce({ actif, onClick, children, className, ...props }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={actif}
      className={cn('flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40',
        actif ? 'border-primary/40 bg-primary/10 font-medium text-primary' : 'border-border bg-card text-foreground hover:border-foreground/30',
        className)} {...props}>
      {children}
    </button>
  );
}

/**
 * @param {{ id: string, label?: string, valeur: string, onChange: (v: string) => void, classes: Array,
 *   anneeCourante?: string, annee?: string, optionToutes?: string, valeurDe?: (c) => string,
 *   compter?: (valeur: string) => number|undefined, requis?: boolean, erreur?: string, disabled?: boolean,
 *   className?: string }} props
 *   `optionToutes` : filtre où « toutes les classes » est permis (valeur '') ; sinon un choix est attendu.
 *   `valeurDe` : valeur d'une classe (par défaut son id ; le libellé complet pour un filtre sur les lignes).
 *   `compter` : nombre de lignes pour un choix (pied du panneau), quand la page le connaît.
 */
export default function SelecteurClasse({
  id, label = 'Classe', valeur, onChange, classes = [], anneeCourante, annee: anneeVoulue,
  optionToutes, valeurDe = (c) => String(c.id), compter, requis = false, erreur, disabled = false, className,
}) {
  const idTitre = useId();
  // Noms complets des filières (référentiel) ; à défaut, le sigle.
  const { nomFiliere, faculteDe } = useNomsFilieres();
  const tous = useMemo(() => (classes ?? []).map((c) => element(c, valeurDe, faculteDe)), [classes, valeurDe, faculteDe]);
  // Année montrée : celle demandée, sinon l'année en cours, sinon la plus ancienne année ouverte.
  const annee = anneeVoulue ?? anneeCourante ?? tous.filter((e) => !e.archivee && e.annee).map((e) => e.annee).sort()[0];
  const elements = annee ? tous.filter((e) => !e.annee || e.annee === annee) : tous;
  const choisi = elements.find((e) => e.valeur === String(valeur ?? ''));
  // Facultés présentes : le choix s'affiche dès qu'une est connue, les intertitres à partir de deux.
  const facultes = [...new Map(elements.filter((e) => e.faculte).map((e) => [e.faculte, e.nomFaculte])).entries()]
    .map(([code, nom]) => ({ code, nom })).sort((a, b) => parNom(a.nom, b.nom));
  const plusieursFacultes = facultes.length > 1;

  // Brouillon du panneau : appliqué seulement par le bouton du pied.
  const [ouvert, setOuvert] = useState(false);
  const [faculte, setFaculte] = useState('');
  const [niveau, setNiveau] = useState('');
  const [filiere, setFiliere] = useState('');
  const [recherche, setRecherche] = useState('');
  const ouvrir = (o) => {
    setOuvert(o);
    if (o) { setFaculte(plusieursFacultes ? (choisi?.faculte ?? '') : ''); setNiveau(choisi?.niveau ?? ''); setFiliere(choisi?.filiere ?? ''); setRecherche(''); }
  };

  const dansFaculte = elements.filter((e) => !faculte || e.faculte === faculte);
  const niveaux = [...new Set(dansFaculte.map((e) => e.niveau))].sort(parNom);
  const dansNiveau = dansFaculte.filter((e) => !niveau || e.niveau === niveau);
  const filieres = [...new Map(dansNiveau.map((e) => [e.filiere, { nom: nomFiliere(e.niveau, e.filiere), faculte: e.faculte, nomFaculte: e.nomFaculte }])).entries()]
    .map(([code, f]) => ({ code, ...f }))
    .filter((f) => !recherche || [f.code, f.nom, f.nomFaculte].some((t) => sansAccents(t).includes(sansAccents(recherche.trim()))))
    .sort((a, b) => parNom(a.nom, b.nom));
  // Sans faculté choisie, la grille est coupée par faculté (intertitre puis ses filières).
  const groupes = plusieursFacultes && !faculte
    ? facultes.map((f) => ({ ...f, filieres: filieres.filter((x) => x.faculte === f.code) })).filter((g) => g.filieres.length)
    : [{ code: '', nom: '', filieres }];
  // Classe désignée par le brouillon : la filière choisie, au niveau choisi (ou au seul niveau qui l'a).
  const candidates = filiere ? dansFaculte.filter((e) => e.filiere === filiere && (!niveau || e.niveau === niveau)) : [];
  const cible = candidates.length === 1 ? candidates[0] : null;
  const niveauxPossibles = candidates.length > 1 ? candidates.map((e) => e.niveau).sort(parNom) : [];
  const valeurBrouillon = cible ? cible.valeur : '';
  // Applicable : une classe précise, ou « toutes » quand c'est permis (ni filière ni faculté choisie :
  // la faculté seule ne désigne pas une classe et ne doit pas passer pour un filtre).
  const applicable = Boolean(cible) || (Boolean(optionToutes) && !filiere && !faculte);

  const choisirFaculte = (f) => {
    setFaculte(f);
    // Filière ou niveau absents de cette faculté : retirés.
    if (!f) return;
    if (filiere && !elements.some((e) => e.faculte === f && e.filiere === filiere)) setFiliere('');
    if (niveau && !elements.some((e) => e.faculte === f && e.niveau === niveau)) setNiveau('');
  };
  const choisirNiveau = (n) => {
    setNiveau(n);
    // La filière choisie n'existe pas à ce niveau : on la retire.
    if (filiere && n && !dansFaculte.some((e) => e.niveau === n && e.filiere === filiere)) setFiliere('');
  };
  const choisirFiliere = (f) => {
    setFiliere(f);
    // Filière présente à un seul niveau : ce niveau est sélectionné d'office.
    const niv = [...new Set(dansFaculte.filter((e) => e.filiere === f).map((e) => e.niveau))];
    if (!niveau && niv.length === 1) setNiveau(niv[0]);
  };
  const appliquer = () => { if (!applicable) return; onChange(valeurBrouillon); setOuvert(false); };
  const reinitialiser = () => { setFaculte(''); setNiveau(''); setFiliere(''); setRecherche(''); };

  const nombre = applicable && compter ? compter(valeurBrouillon) : undefined;
  const nomClasse = (e) => `${e.niveau} ${nomFiliere(e.niveau, e.filiere)}`;
  const texte = choisi ? nomClasse(choisi) : (optionToutes && valeur === '' ? optionToutes : 'Choisir une classe');
  const piedTexte = niveauxPossibles.length ? `Précisez le niveau : ${niveauxPossibles.join(' ou ')}`
    : nombre !== undefined ? pluriel(nombre, 'étudiant')
      : cible ? nomClasse(cible) : (applicable ? optionToutes : 'Choisissez une filière');

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <div className="flex items-center gap-1">
          <Label htmlFor={id}>{label}</Label>
          {requis && <span aria-hidden="true" className="text-sm text-destructive">*</span>}
        </div>
      )}
      <Popover open={ouvert} onOpenChange={ouvrir}>
        <PopoverTrigger asChild>
          <button id={id} type="button" disabled={disabled} aria-haspopup="dialog" aria-invalid={erreur ? 'true' : undefined}
            className={cn('flex h-10 w-full items-center gap-2.5 rounded-lg border border-input bg-card px-3 text-left text-sm outline-none transition-colors',
              'hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
              'aria-invalid:border-destructive')}>
            <span className={cn('min-w-0 flex-1 truncate', !choisi && !(optionToutes && valeur === '') && 'text-muted-foreground')}>{texte}</span>
            <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 text-muted-foreground transition-transform', ouvert && 'rotate-180')} />
          </button>
        </PopoverTrigger>
        {/* Hauteur bornée à l'espace libre sous (ou sur) le champ : le corps défile, le pied et son
            bouton restent visibles même sur un petit écran ou quand la page est déjà descendue. */}
        <PopoverContent align="start" aria-labelledby={idTitre} collisionPadding={16}
          className="flex max-h-[min(40rem,var(--radix-popover-content-available-height))] w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl p-0">
          <div className="defilement-discret min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5">
            <div className="flex items-center justify-between gap-3">
              <p id={idTitre} className="text-base font-semibold text-foreground">Filtrer par classe</p>
              <button type="button" onClick={reinitialiser}
                className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Réinitialiser
              </button>
            </div>

            <div className="relative">
              <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && filieres.length === 1) { e.preventDefault(); choisirFiliere(filieres[0].code); } }}
                placeholder="Rechercher une filière…" aria-label="Rechercher une filière"
                className="h-11 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
            </div>

            {facultes.length > 0 && (
              <div className="space-y-2" role="group" aria-label="Faculté">
                <p className="text-xs font-medium text-muted-foreground">Faculté</p>
                <div className="flex flex-wrap gap-2">
                  <Puce actif={!faculte} onClick={() => choisirFaculte('')}>Toutes</Puce>
                  {facultes.map((f) => (
                    <Puce key={f.code} actif={faculte === f.code} onClick={() => choisirFaculte(f.code)} title={f.code}>{f.nom}</Puce>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2" role="group" aria-label="Niveau d’études">
              <p className="text-xs font-medium text-muted-foreground">Niveau d’études</p>
              <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(niveaux.length + 1, 6)}, minmax(0, 1fr))` }}>
                <Puce actif={!niveau} onClick={() => choisirNiveau('')}>Tous</Puce>
                {niveaux.map((n) => (
                  <Puce key={n} actif={niveau === n} onClick={() => choisirNiveau(n)}
                    className={cn(niveauxPossibles.includes(n) && 'border-primary/60')}>{n}</Puce>
                ))}
              </div>
            </div>

            <div className="space-y-2" role="group" aria-label="Filière">
              <p className="text-xs font-medium text-muted-foreground">Filière</p>
              {optionToutes && !faculte && (
                <Puce actif={!filiere} onClick={() => setFiliere('')} className="w-full justify-between">Toutes les filières</Puce>
              )}
              {filieres.length === 0
                ? <p className="py-2 text-sm text-muted-foreground">Aucune filière ne correspond.</p>
                : (
                  <div className="space-y-3">
                    {groupes.map((g) => (
                      <div key={g.code} role={g.nom ? 'group' : undefined} aria-label={g.nom || undefined}>
                        {g.nom && (
                          <p className="sticky top-0 z-[1] flex items-baseline justify-between gap-2 bg-popover pt-2 pb-1.5 text-xs font-semibold text-foreground">
                            {g.nom}<span className="font-normal text-muted-foreground">{pluriel(g.filieres.length, 'filière')}</span>
                          </p>
                        )}
                        <div className="grid grid-cols-2 gap-2">
                          {g.filieres.map((f) => (
                            <Puce key={f.code} actif={filiere === f.code} onClick={() => choisirFiliere(f.code)} className="justify-start text-left"
                              title={f.nom !== f.code ? f.code : undefined}>{f.nom}</Puce>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-muted/40 px-5 py-3">
            <p className={cn('text-sm', niveauxPossibles.length ? 'font-medium text-warning' : 'text-muted-foreground')}>{piedTexte}</p>
            <button type="button" onClick={appliquer} disabled={!applicable}
              className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
              {optionToutes ? 'Afficher les résultats' : 'Valider'}
            </button>
          </div>
        </PopoverContent>
      </Popover>
      {erreur && <p className="text-xs font-medium text-destructive">{erreur}</p>}
    </div>
  );
}
