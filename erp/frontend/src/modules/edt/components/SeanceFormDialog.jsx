/**
 * Création / modification d'une séance. Les classes et EC proposés sont ceux
 * du périmètre de l'utilisateur (lignes « enseignements ») ; les règles
 * (créneau, période, conflits, quotas) sont vérifiées par le serveur et ses
 * messages s'affichent sous le champ concerné.
 *
 * Ordre de saisie : quoi (classe, matière), qui (enseignant affecté proposé d'office, type),
 * quand (date, créneau choisi d'un clic parmi les créneaux de l'université, ou horaire libre).
 */
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Label } from '@/components/ui/label';
import Champ from '@/components/shared/Champ';
import ErreurFormulaire from '@/components/shared/ErreurFormulaire';
import FormModal from '@/components/shared/FormModal';
import { useToast } from '@/hooks/use-toast';
import { erreursServeur } from '@/lib/erreurs';
import { cn } from '@/lib/utils';
import * as api from '../api';
import { classesEtEcs, useAnnee, useEnseignants, useEnseignements } from '../hooks';
import SelecteurClasse from '@/components/shared/SelecteurClasse';

const CHAMPS = ['classe', 'ec', 'enseignant', 'type_seance', 'date_seance', 'heure_debut', 'heure_fin', 'libelle'];
const TYPES = [['CM', 'Cours magistral'], ['TD', 'Travaux dirigés'], ['TP', 'Travaux pratiques']];
// Créneaux de l'université (le serveur accepte une fin jusqu'à 16:20).
const CRENEAUX = [['09:00', '11:00'], ['11:15', '13:15'], ['14:15', '16:15']];
const hhmm = (v) => String(v ?? '').slice(0, 5);

function valeursInitiales(base) {
  return {
    classe: base.classe ? String(base.classe) : '',
    ec: base.ec ? String(base.ec) : '',
    enseignant: base.enseignant ? String(base.enseignant) : '',
    type_seance: base.type_seance ?? 'CM',
    date_seance: base.date_seance ?? '',
    heure_debut: hhmm(base.heure_debut) || '09:00',
    heure_fin: hhmm(base.heure_fin) || '11:00',
    libelle: base.libelle ?? '',
  };
}

/** Créneau proposé pour une heure de début cliquée dans la grille : celui qui la contient, sinon le suivant. */
function creneauPour(debut) {
  const t = hhmm(debut);
  const trouve = CRENEAUX.find(([d, f]) => t >= d && t < f) ?? CRENEAUX.find(([d]) => t <= d);
  return trouve ?? null;
}

/** Monté à l'ouverture (et démonté à la fermeture) : le formulaire repart toujours de zéro. */
export default function SeanceFormDialog({ seance, initial, onFermer }) {
  const client = useQueryClient();
  const { toast } = useToast();
  const annee = useAnnee();
  const enseignements = useEnseignements(annee.data ? { annee: annee.data.id } : {});
  const enseignants = useEnseignants();
  const classes = classesEtEcs(enseignements.data?.results);

  // Clic dans la grille sur 10:00 : on cale la séance sur le créneau 09:00–11:00.
  const base = seance ?? initial ?? {};
  const cale = !seance?.id && base.heure_debut && !base.heure_fin ? creneauPour(base.heure_debut) : null;
  const form = useForm({ defaultValues: valeursInitiales(cale ? { ...base, heure_debut: cale[0], heure_fin: cale[1] } : base) });
  const [erreurs, setErreurs] = useState({ champs: {}, global: null });
  const [classeChoisie, ecChoisi, typeChoisi, debut, fin] = useWatch({
    control: form.control, name: ['classe', 'ec', 'type_seance', 'heure_debut', 'heure_fin'],
  });
  const surCreneau = CRENEAUX.some(([d, f]) => d === hhmm(debut) && f === hhmm(fin));
  const [horaireLibre, setHoraireLibre] = useState(!surCreneau);

  const enregistrer = useMutation({
    mutationFn: (v) => {
      const d = { ...v, classe: Number(v.classe), ec: Number(v.ec), enseignant: Number(v.enseignant) };
      return seance?.id ? api.modifierSeance(seance.id, d) : api.creerSeance(d);
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['edt'] });
      toast({ title: seance?.id ? 'Séance modifiée' : 'Séance créée en brouillon' });
      onFermer();
    },
    onError: (e) => setErreurs(erreursServeur(e, CHAMPS)),
  });

  const ecs = classes.find((c) => String(c.id) === classeChoisie)?.ecs ?? [];
  // Enseignants affectés à cette matière dans cette classe (et à ce type, quand l'affectation le précise).
  const ligne = (enseignements.data?.results ?? []).find((l) => String(l.ec) === ecChoisi && String(l.classe) === classeChoisie);
  const affectes = (ligne?.affectations ?? []).filter((a) => !a.type_seance || a.type_seance === typeChoisi);
  const idsAffectes = new Set(affectes.map((a) => String(a.enseignant)));
  const listeEnseignants = [...(enseignants.data ?? [])]
    .sort((a, b) => Number(idsAffectes.has(String(b.id))) - Number(idsAffectes.has(String(a.id))) || a.nom_complet.localeCompare(b.nom_complet, 'fr'));

  // Une seule personne affectée : on la propose d'office (sans écraser un choix déjà fait).
  useEffect(() => {
    if (affectes.length === 1 && !form.getValues('enseignant')) {
      form.setValue('enseignant', String(affectes[0].enseignant), { shouldDirty: true });
    }
  }, [ecChoisi, classeChoisie, typeChoisi]); // eslint-disable-line react-hooks/exhaustive-deps

  const erreur = (nom) => erreurs.champs[nom] ?? form.formState.errors[nom]?.message;
  const choisirCreneau = ([d, f]) => {
    form.setValue('heure_debut', d, { shouldDirty: true });
    form.setValue('heure_fin', f, { shouldDirty: true });
    setHoraireLibre(false);
  };

  return (
    <FormModal
      open
      onClose={onFermer}
      title={seance?.id ? 'Modifier la séance' : 'Nouvelle séance'}
      description={seance?.id ? undefined : 'Créée en brouillon : elle n’apparaît aux étudiants qu’une fois publiée.'}
      onConfirm={form.handleSubmit((v) => enregistrer.mutate(v))}
      isPending={enregistrer.isPending}
    >
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Controller name="classe" control={form.control} rules={{ required: 'Ce champ est obligatoire.' }}
            render={({ field }) => (
              <SelecteurClasse id="seance-classe" requis classes={classes} valeur={field.value} erreur={erreur('classe')}
                onChange={(v) => { field.onChange(v); form.setValue('ec', ''); }} />
            )} />
          <Champ nom="ec" label="Matière" type="select" requis register={form.register} erreur={erreur('ec')}
            options={ecs.map((e) => ({ valeur: String(e.id), libelle: `${e.libelle} (${e.code}, ${e.semestre})` }))}
            vide={classeChoisie ? 'Choisir une matière' : 'Choisir d’abord la classe'} />
        </div>

        <div className="space-y-1.5">
          <Label>Type</Label>
          <div role="radiogroup" aria-label="Type de séance" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {TYPES.map(([v, libelle]) => (
              <label key={v} title={libelle}
                className={cn('flex min-h-9 cursor-pointer items-center justify-center rounded-md text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                  typeChoisi === v ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                <input type="radio" value={v} className="sr-only" {...form.register('type_seance')} />
                <span>{v}<span className="hidden font-normal text-muted-foreground sm:inline">, {libelle.toLowerCase()}</span></span>
              </label>
            ))}
          </div>
        </div>

        <Champ nom="enseignant" label="Enseignant" type="select" requis vide="Choisir un enseignant" register={form.register}
          erreur={erreur('enseignant')}
          aide={!ecChoisi ? undefined
            : affectes.length ? `Affecté à cette matière : ${affectes.map((a) => a.enseignant_nom).join(', ')}.`
              : 'Aucun enseignant affecté à cette matière pour ce type.'}
          options={listeEnseignants.map((e) => ({
            valeur: String(e.id),
            libelle: `${e.nom_complet}${e.departement_libelle ? `, ${e.departement_libelle}` : ''}${idsAffectes.has(String(e.id)) ? ' (affecté)' : ''}`,
          }))} />

        <div className="space-y-3 rounded-lg bg-muted/50 p-4">
          <Champ nom="date_seance" label="Date" type="date" requis register={form.register} erreur={erreur('date_seance')} />
          <div className="space-y-1.5">
            <Label>Créneau</Label>
            <div role="radiogroup" aria-label="Créneau" className="flex flex-wrap gap-2">
              {CRENEAUX.map(([d, f]) => {
                const actif = !horaireLibre && d === hhmm(debut) && f === hhmm(fin);
                return (
                  <button key={d} type="button" role="radio" aria-checked={actif} onClick={() => choisirCreneau([d, f])}
                    className={cn('chiffres min-h-9 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      actif ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-foreground/30')}>
                    {d} – {f}
                  </button>
                );
              })}
              <button type="button" role="radio" aria-checked={horaireLibre} onClick={() => setHoraireLibre(true)}
                className={cn('min-h-9 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  horaireLibre ? 'border-primary bg-primary text-primary-foreground' : 'border-dashed border-border bg-card text-muted-foreground hover:text-foreground')}>
                Autre horaire
              </button>
            </div>
          </div>
          {/* Champs d'heure toujours montés (valeurs envoyées au serveur), visibles seulement en horaire libre. */}
          <div hidden={!horaireLibre} className={cn(horaireLibre ? 'grid' : 'hidden', 'grid-cols-2 gap-3')}>
            <Champ nom="heure_debut" label="Début" type="time" requis register={form.register} erreur={erreur('heure_debut')} />
            <Champ nom="heure_fin" label="Fin" type="time" requis register={form.register} erreur={erreur('heure_fin')}
              aide="Fin au plus tard à 16:20." />
          </div>
          {!horaireLibre && (erreur('heure_debut') || erreur('heure_fin')) && (
            <p className="text-xs font-medium text-destructive">{erreur('heure_debut') || erreur('heure_fin')}</p>
          )}
        </div>

        <Champ nom="libelle" label="Intitulé (facultatif)" register={form.register} erreur={erreur('libelle')}
          aide="Par exemple « Contrôle continu »." />
        <ErreurFormulaire message={erreurs.global} />
      </div>
    </FormModal>
  );
}
