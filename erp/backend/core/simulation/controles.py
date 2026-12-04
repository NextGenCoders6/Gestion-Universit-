"""Contrôles de cohérence lancés pendant la simulation : la base et les écrans (API) doivent dire la même chose."""
from collections import defaultdict
from decimal import Decimal

from django.db.models import Q, Sum

from core.simulation.acteurs import donnees, ok

UN_CENTIME = Decimal('0.01')


def _ecart(a, b, tolerance=1.0):
    return abs(float(a or 0) - float(b or 0)) > tolerance


class Controles:
    def __init__(self, sim):
        self.sim = sim

    def signaler(self, gravite, module, titre, detail=None):
        self.sim.rapport.signaler('incoherence', gravite, module, titre, jour=self.sim.horloge.jour, reponse=detail)

    # ── Finance ───────────────────────────────────────────────────────────
    def frais(self):
        from finance.models import FraisScolarite
        payes = dict(FraisScolarite.objects.values_list('pk').annotate(
            s=Sum('paiements__montant', filter=Q(paiements__annule=False))))
        for dossier in FraisScolarite.objects.all():
            attendu = payes.get(dossier.pk) or Decimal(0)
            if abs(dossier.montant_paye - attendu) > UN_CENTIME:
                self.signaler('bloquant', 'finance', 'Montant payé d’un dossier ≠ somme des paiements non annulés',
                              {'dossier': dossier.pk, 'montant_paye': str(dossier.montant_paye), 'somme': str(attendu)})
            if dossier.montant_paye > dossier.montant_du and not dossier.montant_ajuste:
                self.signaler('majeur', 'finance', 'Dossier en trop-perçu sans ajustement',
                              {'dossier': dossier.pk, 'du': str(dossier.montant_du), 'paye': str(dossier.montant_paye)})

    def journal(self):
        from finance.models import Operation
        for contre in Operation.objects.filter(annule__isnull=False).select_related('annule'):
            if contre.montant != -contre.annule.montant:
                self.signaler('bloquant', 'finance', 'Contre-écriture de montant différent de l’opération annulée',
                              {'operation': contre.annule.numero, 'contre': contre.numero,
                               'montants': [str(contre.annule.montant), str(contre.montant)]})
        for modele, champ in (('PaiementEtudiant', 'paiement_etudiant'), ('PaiementPaie', 'paiement_paie'),
                              ('DepenseTransport', 'depense_transport')):
            from django.apps import apps
            classe = apps.get_model('finance', modele)
            for p in classe.objects.filter(annule=True).select_related('operation'):
                if not Operation.objects.filter(annule=p.operation).exists():
                    self.signaler('bloquant', 'finance', f'{modele} annulé sans contre-écriture au journal',
                                  {'id': p.pk})
            for p in classe.objects.filter(annule=False).select_related('operation'):
                if Operation.objects.filter(annule=p.operation).exists():
                    self.signaler('bloquant', 'finance', f'{modele} non annulé mais contre-passé au journal',
                                  {'id': p.pk})

    def tableau_finance(self):
        from core.models import AnneeAcademique
        from finance.models import FraisScolarite, Operation
        annee = AnneeAcademique.objects.filter(libelle=self.sim.LIBELLE).first()
        rep = self.sim.acteur('finance_responsable').get('/api/finance/tableau-de-bord/', {'annee': annee.pk},
                                                          geste='Lire le tableau de bord Finance')
        if not ok(rep):
            return
        t = donnees(rep)
        ops = Operation.objects.filter(annule__isnull=True, annulation__isnull=True,
                                       date__range=(annee.date_debut, annee.date_fin))
        recettes = ops.filter(montant__gt=0).aggregate(s=Sum('montant'))['s'] or 0
        depenses = -(ops.filter(montant__lt=0).aggregate(s=Sum('montant'))['s'] or 0)
        if _ecart(t['recettes'], recettes) or _ecart(t['depenses'], depenses):
            self.signaler('majeur', 'finance', 'Tableau de bord : recettes/dépenses ≠ journal',
                          {'ecran': [t['recettes'], t['depenses']], 'journal': [str(recettes), str(depenses)]})
        dossiers = FraisScolarite.objects.filter(inscription__annee=annee).exclude(inscription__statut='abandonnee')
        encaisses = sum(min(d.montant_paye, d.montant_du) for d in dossiers)
        if _ecart(t['frais_encaisses'], encaisses):
            self.signaler('majeur', 'finance', 'Tableau de bord : frais encaissés ≠ dossiers',
                          {'ecran': t['frais_encaisses'], 'base': str(encaisses)})
        # Les frais encaissés des abandons sortent du taux de recouvrement mais restent dans les recettes.
        abandons = FraisScolarite.objects.filter(inscription__annee=annee, inscription__statut='abandonnee',
                                                 montant_paye__gt=0).count()
        if abandons and not self.sim.deja_note('abandons_recettes'):
            self.signaler('mineur', 'finance',
                          'Tableau de bord : les paiements des étudiants abandonnés comptent dans les recettes mais '
                          'pas dans les frais encaissés (deux totaux qui ne se recoupent pas)', {'dossiers': abandons})

    def paie(self):
        from finance.models import Paie
        for p in Paie.objects.filter(origine='salaire', montant_ajuste=False).select_related('contrat'):
            if p.montant_du != p.contrat.salaire_mensuel:
                self.signaler('majeur', 'finance', 'Salaire dû ≠ salaire du contrat',
                              {'paie': p.pk, 'du': str(p.montant_du), 'contrat': str(p.contrat.salaire_mensuel)})
        for p in Paie.objects.filter(origine='vacation').select_related('vacation'):
            if p.vacation and p.montant_du != p.vacation.montant and not p.montant_ajuste:
                self.signaler('majeur', 'finance', 'Paie de vacation ≠ montant de la vacation', {'paie': p.pk})
            if p.vacation and abs(p.vacation.montant - p.vacation.heures_retenues * p.vacation.taux_horaire) > UN_CENTIME:
                self.signaler('majeur', 'rh', 'Montant de vacation ≠ heures retenues × taux', {'vacation': p.vacation.pk})

    # ── Scolarité ─────────────────────────────────────────────────────────
    def notes(self):
        from scolarite.models import Note
        for n in Note.objects.exclude(moyenne__isnull=True).iterator(chunk_size=5000):
            valeur = n.calculer()
            if valeur is None or abs(float(n.moyenne) - valeur) > 0.011:
                self.signaler('bloquant', 'scolarite', 'Moyenne d’EC enregistrée ≠ calcul', {'note': n.pk})

    def resultats(self, classe_id, semestre):
        from core.models import Classe
        from scolarite import moteur
        from scolarite.models import ResultatSemestre
        classe = Classe.objects.get(pk=classe_id)
        lignes = {l['inscription'].pk: l for l in moteur.deliberation(classe, semestre)}
        for r in ResultatSemestre.objects.filter(inscription__classe=classe, semestre=semestre):
            ligne = lignes.get(r.inscription_id)
            if ligne is None:
                continue
            if ligne['decision'] != r.decision or abs(float(r.moyenne) - float(ligne['moyenne'])) > 0.011:
                self.signaler('majeur', 'scolarite', 'Résultat enregistré ≠ nouveau calcul de la délibération',
                              {'classe': classe.libelle, 'semestre': semestre, 'inscription': r.inscription_id,
                               'enregistre': [str(r.moyenne), r.decision],
                               'calcul': [ligne['moyenne'], ligne['decision']]})

    def rattrapage_absents(self):
        from scolarite.models import Note
        ignores = Note.objects.filter(est_absent=True, note_sr__isnull=False, moyenne=0).count()
        if ignores:
            self.signaler('majeur', 'scolarite',
                          'Note de rattrapage ignorée pour un étudiant absent en session (moyenne reste 0)',
                          {'notes': ignores})

    # ── EDT ───────────────────────────────────────────────────────────────
    def edt(self):
        from edt.models import Seance
        from edt.quotas import STATUTS_COMPTES
        seances = Seance.objects.filter(statut__in=STATUTS_COMPTES).select_related('ec')
        heures, par_jour = defaultdict(float), defaultdict(float)
        for s in seances:
            jour, debut, fin = s.creneau_effectif()
            duree = Seance.calculer_duree_effective(debut, fin)
            heures[(s.ec_id, s.classe_id)] += duree
            par_jour[(s.classe_id, jour)] += duree
        for (ec, classe), h in heures.items():
            plafond = self.sim.credits_ec.get(ec, 0) * 12
            if plafond and h > plafond + 0.01:
                self.signaler('majeur', 'edt', 'Quota d’heures d’un EC dépassé', {'ec': ec, 'classe': classe, 'heures': h})
        for (classe, jour), h in par_jour.items():
            if h > 6.01:
                self.signaler('majeur', 'edt', 'Plus de 6 h de cours dans la journée pour une classe',
                              {'classe': classe, 'jour': str(jour), 'heures': h})
        rep = self.sim.acteur('edt_responsable').get('/api/edt/seances/conflits/', geste='Lire les conflits')
        if ok(rep) and donnees(rep).get('count'):
            self.signaler('majeur', 'edt', 'Conflits entre séances publiées', {'count': donnees(rep)['count']})

    # ── RH / Logistique ───────────────────────────────────────────────────
    def tableau_rh(self):
        from core.models import Enseignant
        from rh.contrats import q_en_cours
        rep = self.sim.acteur('rh_responsable').get('/api/rh/tableau-de-bord/', geste='Lire le tableau de bord RH')
        if not ok(rep):
            return
        t = donnees(rep)
        jour = self.sim.horloge.jour
        actifs = Enseignant.objects.filter(
            personne__contrats__in=__import__('rh.models', fromlist=['Contrat']).Contrat.objects.filter(q_en_cours(jour))
        ).distinct().count()
        if t['enseignants_actifs'] != actifs:
            self.signaler('majeur', 'rh', 'Tableau de bord RH : enseignants actifs ≠ contrats en cours',
                          {'ecran': t['enseignants_actifs'], 'base': actifs})

    def logistique(self):
        from logistique.models import AffectationTransport
        from rh.contrats import contrat_en_cours
        jour = self.sim.horloge.jour
        rep = self.sim.acteur('logistique_responsable').get('/api/logistique/tableau-de-bord/',
                                                             geste='Lire le tableau de bord Logistique')
        if not ok(rep):
            return
        alertes = {a['affectation'] for a in donnees(rep)['alertes']}
        attendues = {a.pk for a in AffectationTransport.objects.filter(date_debut__lte=jour)
                     .filter(Q(date_fin__isnull=True) | Q(date_fin__gte=jour)).select_related('chauffeur__personne')
                     if not contrat_en_cours(a.chauffeur.personne, jour)}
        if alertes != attendues:
            self.signaler('majeur', 'logistique', 'Alertes chauffeur ≠ contrats', {'ecran': sorted(alertes),
                                                                                  'base': sorted(attendues)})

    # ── Mon espace ────────────────────────────────────────────────────────
    def espace_etudiant(self):
        from django.contrib.auth.models import User
        from finance.models import FraisScolarite
        if not User.objects.filter(username='etudiant').exists():
            return  # compte créé après la rentrée
        etudiant = self.sim.acteur('etudiant')
        rep = etudiant.get('/api/scolarite/moi/frais/', geste='Mon espace : frais')
        if ok(rep):
            for d in donnees(rep):
                base = FraisScolarite.objects.get(pk=d['id'])
                if _ecart(d['reste'], base.reste, 0.01):
                    self.signaler('majeur', 'scolarite', 'Mon espace : reste à payer ≠ dossier',
                                  {'ecran': d['reste'], 'base': str(base.reste)})
        etudiant.get('/api/scolarite/moi/notes/', geste='Mon espace : notes')
        etudiant.get('/api/scolarite/moi/planning/', geste='Mon espace : planning')
        etudiant.get('/api/scolarite/moi/enseignants/', geste='Mon espace : enseignants')

    def tout(self):
        for controle in (self.frais, self.journal, self.tableau_finance, self.paie, self.notes, self.edt,
                         self.tableau_rh, self.logistique, self.espace_etudiant, self.rattrapage_absents):
            try:
                controle()
            except Exception as exc:  # noqa: BLE001 — un contrôle qui casse est lui-même un signal
                self.signaler('mineur', 'simulation', f'Contrôle {controle.__name__} interrompu : {exc!r}')
