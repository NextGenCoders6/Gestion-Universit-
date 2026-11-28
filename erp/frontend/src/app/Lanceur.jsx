/**
 * Launchpad (écran des modules) : salutation et année en cours, puis « À traiter » (les alertes des
 * tuiles, regroupées), une tuile par module qui porte un chiffre vivant calculé par le serveur dans le
 * périmètre de la personne (GET /api/core/lanceur/), enfin une ligne d'accès rapides selon les droits.
 */
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Inbox, UserCircle } from '@/components/ui/icons';
import pictogrammeUccb from '@/assets/marque/pictogramme-uccb.svg';
import BandeTricolore from '@/components/shared/BandeTricolore';
import { lireLanceur } from '@/api/lanceur';
import { dateLongue, salutation } from '@/lib/dates';
import useAuthStore, { aRole } from '@/store/authStore';
import AccesRapides from './lanceur/AccesRapides';
import TuileModule from './lanceur/TuileModule';
import MenuUtilisateur from './MenuUtilisateur';
import { CANVAS_MON_ESPACE, COULEUR_MON_ESPACE, espacePersonnelSeul, menuVisible, modulesVisibles } from './modules';

function Groupe({ titre, children }) {
  return (
    <section className="space-y-3">
      <h2 className="titre-groupe">{titre}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-4">{children}</div>
    </section>
  );
}

/** Salutation au prénom (nom complet faute de prénom) et année académique en cours. */
function Bienvenue({ user, maintenant }) {
  const nom = user?.prenom || user?.nom_complet || '';
  return (
    <header className="space-y-1">
      {user?.annee_courante && (
        <p className="text-sm text-muted-foreground">Année académique <span className="chiffres">{user.annee_courante}</span></p>
      )}
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-titre sm:text-3xl">
        {nom ? `${salutation(maintenant)}, ${nom}` : salutation(maintenant)}
      </h1>
    </header>
  );
}

/** « À traiter » : une ligne par tuile en alerte, qui mène au module ; rien sans alerte. */
function ATraiter({ alertes }) {
  if (!alertes.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="titre-groupe">À traiter</h2>
      <ul className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
        {alertes.map((a) => (
          <li key={a.to}>
            <Link to={a.to}
              className="group flex min-h-[4.5rem] items-center gap-3.5 rounded-xl border border-border bg-card px-4 py-3 shadow-card transition-shadow hover:shadow-card-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-warning/10 text-warning dark:bg-warning/15">
                <AlertTriangle className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{a.detail}</span>
                <span className="block text-[13px] text-muted-foreground">{a.module}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Lanceur() {
  const user = useAuthStore((state) => state.user);
  const espacePersonnel = useAuthStore((state) => aRole(state, 'etudiant') || aRole(state, 'enseignant'));
  const modules = modulesVisibles(user);
  const resumes = useQuery({ queryKey: ['lanceur'], queryFn: lireLanceur, enabled: modules.length > 0 });

  // Rien d'autre à choisir que son espace personnel : on y va directement.
  if (espacePersonnelSeul(user)) return <Navigate to="/moi" replace />;

  const vide = modules.length === 0 && !espacePersonnel;
  const parModule = Object.fromEntries((resumes.data ?? []).map((r) => [r.module, r]));
  // undefined pendant le chargement (pas encore de chiffre), null si le serveur n'en donne pas.
  const valeurDe = (r) => {
    if (resumes.isError) return null;
    if (!r) return resumes.isPending ? undefined : null;
    return r.valeur;
  };
  const niveaux = (code) => user?.modules?.find((m) => m.code === code)?.niveaux ?? [];
  const alertes = modules
    .filter((m) => parModule[m.code]?.ton === 'alerte' && parModule[m.code]?.detail)
    .map((m) => ({ to: m.chemin, module: m.libelle, detail: parModule[m.code].detail }));
  const maintenant = new Date();
  const rapides = modules.flatMap((m) => menuVisible(m, niveaux(m.code))
    .filter((item) => item.rapide)
    .map((item) => ({ libelle: item.libelle, to: `${m.chemin}/${item.chemin}`, icone: item.icone })));

  return (
    <div className="min-h-dvh bg-canvas" style={{ '--canvas': CANVAS_MON_ESPACE }}>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-border bg-card px-4 md:px-8">
        <BandeTricolore className="absolute inset-x-0 top-0" />
        <div className="flex min-w-0 items-center gap-2.5">
          <img src={pictogrammeUccb} alt="" className="size-8 shrink-0" />
          <p className="truncate text-[15px] font-bold tracking-tight text-foreground">UCCB <span className="font-normal text-muted-foreground">· ERP</span></p>
        </div>
        <div className="flex items-center gap-4">
          <p className="hidden text-sm text-muted-foreground sm:block">{dateLongue(maintenant)}</p>
          <MenuUtilisateur />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 md:px-8 md:py-10">
        <Bienvenue user={user} maintenant={maintenant} />
        {vide ? (
          <div className="carte flex flex-col items-center gap-3 py-16 text-center">
            <Inbox className="size-10 text-muted-foreground" />
            <p className="max-w-sm text-sm text-muted-foreground">
              Aucun module ne vous est attribué. Contactez l’administrateur.
            </p>
          </div>
        ) : (
          <>
            <ATraiter alertes={alertes} />
            {espacePersonnel && (
              <Groupe titre="Mon espace">
                <TuileModule to="/moi" titre="Mon espace" sousTitre="Planning, notes, documents"
                  icone={UserCircle} couleur={COULEUR_MON_ESPACE} />
              </Groupe>
            )}
            {modules.length > 0 && (
              <Groupe titre="Modules">
                {modules.map((m) => {
                  const r = parModule[m.code];
                  return (
                    <TuileModule key={m.code} to={m.chemin} titre={m.libelle} icone={m.icone} couleur={m.couleur}
                      chargement={resumes.isPending} sousTitre={r?.libelle} unite={r?.unite} detail={r?.detail} ton={r?.ton}
                      valeur={valeurDe(r)} />
                  );
                })}
              </Groupe>
            )}
            <AccesRapides liens={rapides} />
          </>
        )}
      </main>
    </div>
  );
}
