/** Notes et résultats de l'étudiant, par année puis par semestre (un semestre par carte, pleine largeur) :
 *  en tête, moyenne, crédits et décision une fois le semestre délibéré ; dessous, le détail par UE et EC. */
import { useQuery } from '@tanstack/react-query';
import EtatRequete from '@/components/shared/EtatRequete';
import PageHeader from '@/components/shared/PageHeader';
import { cn } from '@/lib/utils';
import { useEcranEtroit } from '@/hooks/useMediaQuery';
import { classeTon } from '@/lib/tons';
import * as api from '../api';

const note = (v) => (v === null || v === undefined ? null : Number(v).toFixed(2).replace('.', ','));
const libelleSemestre = (s) => (/^S\d+$/.test(s) ? `Semestre ${s.slice(1)}` : s);

/** Une note dans le tableau : tiret discret si absente, « ABS » si absent. Seules les moyennes (`forte`)
 *  passent en rouge sous 10 : colorer aussi devoirs et sessions rendrait le tableau illisible. */
function Note({ valeur, absent, forte }) {
  if (absent) return <span className="font-medium text-warning">ABS</span>;
  const texte = note(valeur);
  if (texte === null) return <span className="text-muted-foreground/60">—</span>;
  return <span className={cn(forte ? 'font-semibold' : 'text-foreground', forte && (Number(valeur) < 10 ? 'text-destructive' : 'text-foreground'))}>{texte}</span>;
}

function Chiffre({ libelle, children }) {
  return (
    <div className="min-w-[6rem]">
      <p className="text-xs font-medium text-muted-foreground">{libelle}</p>
      <p className="chiffres mt-1 text-xl font-semibold leading-tight text-foreground">{children}</p>
    </div>
  );
}

function EnTeteSemestre({ s }) {
  const r = s.resultat;
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-b border-border px-5 py-5 sm:px-6">
      <h3 className="text-lg font-semibold tracking-tight text-foreground">{libelleSemestre(s.semestre)}</h3>
      {r ? (
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <Chiffre libelle="Moyenne">{note(r.moyenne)}<span className="ml-1 text-sm font-medium text-muted-foreground">/ 20</span></Chiffre>
          <Chiffre libelle="Crédits obtenus">{r.credits_obtenus}<span className="ml-1 text-sm font-medium text-muted-foreground">/ {r.credits_totaux}</span></Chiffre>
          {r.mention && r.mention !== 'NÉANT' && <Chiffre libelle="Mention">{r.mention}</Chiffre>}
          <span className={cn('rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset', classeTon(r.decision === 'ADMIS' ? 'vert' : 'rouge'))}>
            {r.decision}
          </span>
        </div>
      ) : (
        <span className={cn('rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset', classeTon('gris'))}>
          {s.deliberee ? 'Délibéré — résultat masqué' : 'En attente de délibération'}
        </span>
      )}
    </header>
  );
}

const TH = 'px-4 py-3 text-right text-xs font-semibold text-muted-foreground';
const TD = 'chiffres px-4 py-3.5 text-right';

/** Version téléphone : une UE par bloc, chaque EC sur deux lignes (libellé et moyenne, puis le détail des notes). */
function NotesMobile({ s, r }) {
  return (
    <div className="divide-y divide-border">
      {s.ues.map((u) => (
        <div key={u.id}>
          <div className="flex items-start justify-between gap-3 bg-muted/40 px-4 py-2.5">
            <div className="min-w-0"><p className="text-sm font-semibold text-foreground">{u.libelle}</p><p className="text-xs text-muted-foreground">{u.code}</p></div>
            {r && <span className="chiffres shrink-0 text-sm"><Note valeur={u.moyenne_ue} forte /></span>}
          </div>
          <ul className="divide-y divide-border/60">
            {u.ecs.map((e) => (
              <li key={e.id} className="space-y-1 px-4 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-sm text-foreground">{e.libelle}</p>
                  <span className="chiffres shrink-0 text-sm"><Note valeur={e.note} forte /></span>
                </div>
                <p className="chiffres flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <span>{e.credits} crédit{e.credits > 1 ? 's' : ''}</span>
                  <span>Devoir <Note valeur={e.devoir} absent={e.absent} /></span>
                  <span>Session <Note valeur={e.session} absent={e.absent} /></span>
                  {e.sr != null && <span>Rattrapage <Note valeur={e.sr} /></span>}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Semestre({ s }) {
  const r = s.resultat;
  const etroit = useEcranEtroit();
  return (
    <section className="carte overflow-hidden">
      <EnTeteSemestre s={s} />
      {s.ues.length === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground sm:px-6">Aucune note pour ce semestre pour l’instant.</p> : etroit ? <NotesMobile s={s} r={r} /> : (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[42rem] text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground sm:pl-6">Élément constitutif</th>
              <th className={cn(TH, 'w-20')}>Crédits</th>
              <th className={cn(TH, 'w-24')}>Devoir</th>
              <th className={cn(TH, 'w-24')}>Session</th>
              <th className={cn(TH, 'w-28')}>Rattrapage</th>
              <th className={cn(TH, 'w-28 sm:pr-6')}>Moyenne</th>
            </tr>
          </thead>
          <tbody>
            {s.ues.flatMap((u) => [
              <tr key={`ue-${u.id}`} className="border-b border-border bg-muted/40">
                <td colSpan={5} className="px-4 py-3 sm:pl-6">
                  <span className="font-semibold text-foreground">{u.libelle}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{u.code}</span>
                </td>
                <td className={cn(TD, 'sm:pr-6')}>{r ? <Note valeur={u.moyenne_ue} forte /> : null}</td>
              </tr>,
              ...u.ecs.map((e) => (
                <tr key={e.id} className="border-b border-border/60 last:border-b-0">
                  <td className="py-3.5 pl-8 pr-4 text-foreground sm:pl-10">{e.libelle}</td>
                  <td className={cn(TD, 'text-muted-foreground')}>{e.credits}</td>
                  <td className={TD}><Note valeur={e.devoir} absent={e.absent} /></td>
                  <td className={TD}><Note valeur={e.session} absent={e.absent} /></td>
                  <td className={TD}><Note valeur={e.sr} /></td>
                  <td className={cn(TD, 'sm:pr-6')}><Note valeur={e.note} forte /></td>
                </tr>
              )),
            ])}
          </tbody>
        </table>
      </div>
      )}
    </section>
  );
}

export default function MesNotes() {
  const notes = useQuery({ queryKey: ['moi', 'notes'], queryFn: api.mesNotes });
  return (
    <div className="space-y-6">
      <PageHeader titre="Notes et résultats" description={notes.data ? `Matricule ${notes.data.matricule}` : undefined} />
      <EtatRequete requete={notes} lignes={2}>
        {(d) => (d.inscriptions?.length === 0
          ? <p className="text-sm text-muted-foreground">Aucune inscription pour l’instant.</p>
          : d.inscriptions.map((i) => (
            <div key={i.inscription} className="space-y-4">
              <h2 className="titre-section">{i.classe}</h2>
              {i.resultats_masques && (
                <p role="status" className={cn('rounded-lg px-4 py-3 text-sm ring-1 ring-inset', classeTon('ambre'))}>
                  {i.message_resultats}
                </p>
              )}
              <div className="space-y-6">
                {i.semestres.map((s) => <Semestre key={s.semestre} s={s} />)}
              </div>
            </div>
          )))}
      </EtatRequete>
    </div>
  );
}
