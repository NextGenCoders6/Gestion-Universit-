/** Calculs de l'accueil de « Mon espace », à partir des réponses des endpoints /moi/. */

function enDate(jour, heure) {
  const [a, m, j] = jour.split('-').map(Number);
  const [h, min] = heure.split(':').map(Number);
  return new Date(a, m - 1, j, h, min);
}

/** Début et fin réels d'une séance : le créneau effectif tient compte d'un report. */
export function debutFin(seance) {
  const c = seance.creneau_effectif;
  return c
    ? { debut: enDate(c.jour, c.debut), fin: enDate(c.jour, c.fin) }
    : { debut: enDate(seance.date_seance, seance.heure_debut), fin: enDate(seance.date_seance, seance.heure_fin) };
}

const memeJour = (a, b) => a.toDateString() === b.toDateString();

/** Échéance d'un cours par rapport à maintenant : « En cours », « Dans 25 min », « Aujourd’hui »,
 *  « Demain », sinon le jour en toutes lettres (« Lundi 30 novembre »). */
export function echeance(debut, fin, maintenant) {
  if (debut <= maintenant && maintenant < fin) return 'En cours';
  const minutes = Math.round((debut - maintenant) / 60000);
  if (minutes < 60) return `Dans ${Math.max(1, minutes)} min`;
  if (memeJour(debut, maintenant)) return 'Aujourd’hui';
  const demain = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + 1);
  if (memeJour(debut, demain)) return 'Demain';
  const texte = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(debut);
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** Total des heures de cours, arrondi à la demi-heure. */
export function heuresSeances(seances) {
  const minutes = (seances ?? []).reduce((total, s) => {
    const { debut, fin } = debutFin(s);
    return total + (fin - debut) / 60000;
  }, 0);
  return Math.round(minutes / 30) / 2;
}

/** Séances pas encore terminées, de la plus proche à la plus lointaine. */
export function prochainesSeances(seances, maintenant, n = 5) {
  return (seances ?? [])
    .map((s) => ({ s, ...debutFin(s) }))
    .filter(({ fin }) => fin > maintenant)
    .sort((a, b) => a.debut - b.debut)
    .slice(0, n)
    .map(({ s }) => s);
}

/** Dernier semestre délibéré, en remontant les inscriptions de la plus récente à la plus ancienne.
 *  Une inscription aux résultats masqués arrête la recherche : on affiche son message, rien de plus ancien. */
export function dernierResultat(notes) {
  for (const inscription of notes?.inscriptions ?? []) {
    if (inscription.resultats_masques) return { masque: inscription.message_resultats };
    const semestre = [...(inscription.semestres ?? [])].reverse().find((x) => x.deliberee && x.resultat);
    if (semestre) {
      return { semestre: semestre.semestre, moyenne: semestre.resultat.moyenne, decision: semestre.resultat.decision,
        ues: semestre.ues ?? [] };
    }
  }
  return null;
}

const memeCreneau = (a, b) => {
  const x = debutFin(a);
  const y = debutFin(b);
  return x.debut.getTime() === y.debut.getTime() && x.fin.getTime() === y.fin.getTime();
};

/** Une seule séance par paire mutualisée de même créneau (la plus petite clé, comme le serveur),
 *  avec `classes` : la classe de la séance, puis celle de la séance liée regroupée. */
export function regrouperMutualisees(seances) {
  const parId = new Map((seances ?? []).map((s) => [s.id, s]));
  return (seances ?? []).flatMap((s) => {
    const partenaire = s.seance_liee ? parId.get(s.seance_liee) : undefined;
    const regroupe = partenaire && memeCreneau(s, partenaire);
    if (regroupe && s.id > partenaire.id) return [];
    return [{ ...s, classes: regroupe ? [s.classe_libelle, partenaire.classe_libelle] : [s.classe_libelle] }];
  });
}

export function dossierCourant(frais) {
  if (!frais?.length) return null;
  return frais.find((d) => d.inscription_statut === 'active') ?? frais[0];
}

export function bilanEnseignements(affectations) {
  const liste = affectations ?? [];
  return {
    faites: liste.reduce((t, a) => t + a.heures_effectuees, 0),
    prevues: liste.reduce((t, a) => t + a.heures_prevues, 0),
    classes: new Set(liste.map((a) => a.classe)).size,
  };
}

/** Crédits obtenus sur l'année en cours (inscription la plus récente), semestres délibérés seulement.
 *  Null si rien n'est délibéré ou si les résultats sont masqués. */
export function creditsAnnee(notes) {
  const inscription = notes?.inscriptions?.[0];
  if (!inscription || inscription.resultats_masques) return null;
  const deliberes = (inscription.semestres ?? []).filter((x) => x.deliberee && x.resultat);
  if (deliberes.length === 0) return null;
  return {
    obtenus: deliberes.reduce((t, x) => t + (x.resultat.credits_obtenus ?? 0), 0),
    totaux: deliberes.reduce((t, x) => t + (x.resultat.credits_totaux ?? 0), 0),
    semestres: deliberes.length,
  };
}

/** Lundi (00:00) de la semaine d'une date. */
export function lundiDe(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
}

/** Séances d'une semaine (du lundi donné au dimanche inclus). */
export function seancesDeLaSemaine(seances, lundi) {
  const fin = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + 7);
  return (seances ?? []).filter((x) => { const { debut } = debutFin(x); return debut >= lundi && debut < fin; });
}

/** Semaine montrée sur l'accueil : la semaine en cours ; le week-end, une fois ses cours terminés
 *  (samedi après le dernier cours, dimanche), elle n'a plus rien à dire : on montre la suivante. */
export function semaineAffichee(maintenant, seances) {
  const lundi = lundiDe(maintenant);
  const weekEnd = maintenant.getDay() === 0 || maintenant.getDay() === 6;
  const resteAFaire = seancesDeLaSemaine(seances, lundi).some((x) => debutFin(x).fin > maintenant);
  if (!weekEnd || resteAFaire) return { lundi, prochaine: false };
  return { lundi: new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + 7), prochaine: true };
}

/** Heures faites (séances terminées) et prévues sur un ensemble de séances. */
export function bilanSemaine(seances, maintenant) {
  const liste = seances ?? [];
  return {
    faites: heuresSeances(liste.filter((x) => debutFin(x).fin <= maintenant)),
    prevues: heuresSeances(liste),
  };
}

/** Points à traiter, du plus urgent au moins urgent : mensualité en retard, résultats masqués,
 *  échéance dans moins de 15 jours. `ton` : danger ou warning. */
export function alertesEtudiant({ dossier, notes, maintenant }) {
  const alertes = [];
  if (dossier?.en_retard) {
    alertes.push({ id: 'retard', ton: 'danger', lien: '/moi/frais', action: 'Voir mes frais',
      texte: `Mensualité en retard : ${fcfa(dossier.montant_en_retard)} à régler.` });
  }
  const masquee = notes?.inscriptions?.find((i) => i.resultats_masques);
  if (masquee) {
    alertes.push({ id: 'masques', ton: 'warning', lien: '/moi/frais', action: 'Voir mes frais',
      texte: masquee.message_resultats || 'Vos résultats sont masqués.' });
  }
  const p = dossier?.prochaine_echeance;
  if (!dossier?.en_retard && p) {
    const [a, m, j] = p.date_limite.split('-').map(Number);
    const jours = Math.ceil((new Date(a, m - 1, j) - maintenant) / 86400000);
    const reste = p.montant - (p.paye ?? 0);
    if (reste > 0 && jours >= 0 && jours <= 15) {
      alertes.push({ id: 'echeance', ton: 'warning', lien: '/moi/frais', action: 'Voir mes frais',
        texte: `Échéance de ${fcfa(reste)} avant le ${deux(j)}/${deux(m)}/${a}.` });
    }
  }
  return alertes;
}

const deux = (n) => String(n).padStart(2, '0');
const fcfa = (v) => `${Number(v ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} FCFA`;
