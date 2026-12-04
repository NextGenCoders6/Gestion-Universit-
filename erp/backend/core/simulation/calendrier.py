"""Déroulé de l'année 2026-2027, jour par jour, joué par l'API avec le compte de chaque profil.

Le temps avance d'un jour à l'autre (dimanches sautés). Chaque jour exécute les événements prévus à sa date
(file `self.agenda`) ; les gestes récurrents (séances de la semaine, carburant, paie, contrôles) y sont
programmés au fil de l'eau.
"""
import math
import random
import time
from collections import defaultdict
from datetime import date, timedelta

from core.simulation import planificateur
from core.simulation.acteurs import Acteur, donnees, ok
from core.simulation.controles import Controles
from core.simulation.horloge import Horloge
from core.simulation.population import Population
from core.simulation.rapport import Rapport

DEBUT = date(2026, 9, 1)
FIN = date(2027, 7, 31)
RENTREE = date(2026, 10, 1)

# Semaines d'enseignement (lundis) : vacances de Noël et de Pâques, examens de février et de juillet exclus.
SEMAINES_S1 = [date(2026, 10, 5) + timedelta(weeks=i) for i in range(17)
               if date(2026, 10, 5) + timedelta(weeks=i) not in (date(2026, 12, 21), date(2026, 12, 28))]
SEMAINES_S2 = [date(2027, 2, 22) + timedelta(weeks=i) for i in range(19)
               if date(2027, 2, 22) + timedelta(weeks=i) != date(2027, 3, 29)]
FERIES = {date(2026, 11, 28), date(2027, 5, 1), date(2027, 5, 6), date(2027, 5, 17), date(2027, 6, 10)}

# Répartition des effectifs par niveau (part des étudiants).
PARTS = {'L1': 0.40, 'L2': 0.27, 'L3': 0.21, 'M1': 0.08, 'M2': 0.04}
PARTS_PORTAIL = {'MIP': 0.45, 'BCG': 0.25, 'ECO': 0.30}
TARIFS = {'L1': 1_200_000, 'L2': 1_300_000, 'L3': 1_400_000, 'M1': 1_800_000, 'M2': 2_000_000}
AGES = {'L1': (17, 21), 'L2': (18, 23), 'L3': (19, 25), 'M1': (21, 28), 'M2': (22, 30)}
THEMES = {
    'INFO': ('Algorithmique', 'Programmation', 'Bases de données', 'Réseaux', 'Systèmes', 'Génie logiciel',
             'Compilation', 'Sécurité', 'Intelligence artificielle', 'Web', 'Cloud', 'Recherche opérationnelle'),
    'MATH': ('Analyse', 'Algèbre', 'Probabilités', 'Statistique', 'Topologie', 'Géométrie', 'Calcul différentiel',
             'Analyse numérique', 'Optimisation', 'Logique', 'Mesure', 'Équations différentielles'),
    'BIO': ('Biologie cellulaire', 'Génétique', 'Microbiologie', 'Écologie', 'Physiologie', 'Biochimie',
            'Botanique', 'Zoologie', 'Immunologie', 'Biologie moléculaire', 'Parasitologie', 'Évolution'),
    'CHIM': ('Chimie générale', 'Chimie organique', 'Chimie minérale', 'Thermochimie', 'Spectroscopie',
             'Chimie analytique', 'Cinétique', 'Électrochimie', 'Polymères', 'Chimie des solutions', 'Catalyse',
             'Chimie industrielle'),
    'ECO': ('Microéconomie', 'Macroéconomie', 'Économétrie', 'Économie du développement', 'Économie publique',
            'Croissance', 'Commerce international', 'Monnaie', 'Histoire économique', 'Économie du travail',
            'Économie de l’environnement', 'Politique économique'),
    'FIN': ('Finance d’entreprise', 'Marchés financiers', 'Comptabilité', 'Fiscalité', 'Banque', 'Assurance',
            'Gestion de portefeuille', 'Audit', 'Contrôle de gestion', 'Finance publique', 'Microfinance',
            'Évaluation d’entreprise'),
    'GEST': ('Management', 'Gestion des ressources humaines', 'Droit des affaires', 'Organisation', 'Stratégie',
             'Logistique', 'Gestion de projet', 'Comptabilité de gestion', 'Entrepreneuriat', 'Qualité',
             'Systèmes d’information', 'Éthique des affaires'),
    'MKT': ('Marketing fondamental', 'Comportement du consommateur', 'Communication', 'Étude de marché',
            'Marketing digital', 'Distribution', 'Vente', 'Marketing international', 'Publicité',
            'Marketing des services', 'Relation client', 'Stratégie de marque'),
}


class Simulation:
    LIBELLE = '2026-2027'
    LIBELLE_SUIVANTE = '2027-2028'

    def __init__(self, *, effectif=1500, graine=2026, jusqu_au=FIN, journal=print):
        self.effectif = effectif
        self.graine = graine
        self.jusqu_au = jusqu_au
        self.log = journal
        self.rng = random.Random(graine)
        self.pop = Population(self.rng)
        self.horloge = Horloge(DEBUT)
        self.rapport = Rapport()
        self.controles = Controles(self)
        self.acteurs = {}
        self.agenda = defaultdict(list)
        self.notes_vues = set()
        # Mémoire de la simulation (identifiants, profils, plannings).
        self.credits_ec = {}           # ec_id → crédits
        self.semestre_ec = {}          # ec_id → 'S1'…
        self.cours = {}                # (ec, classe) → enseignant
        self.grilles = {}              # période → planificateur.Grille
        self.etudiants = {}            # personne_id → dict(inscription, classe, niveau, payeur, dossier…)
        self.vacataires = set()
        self.seances_semaine = defaultdict(list)

    # ── outillage ─────────────────────────────────────────────────────────
    def acteur(self, username):
        if username not in self.acteurs:
            acteur = Acteur(self, username)
            acteur.connecter()
            self.acteurs[username] = acteur
        return self.acteurs[username]

    def programmer(self, jour, action, *args):
        if jour < self.horloge.jour:
            jour = self.horloge.jour
        if jour.weekday() == 6:
            jour += timedelta(days=1)
        self.agenda[jour].append((action, args))

    def deja_note(self, cle):
        if cle in self.notes_vues:
            return True
        self.notes_vues.add(cle)
        return False

    def ecart_parcours(self, module, titre, detail=''):
        if not self.deja_note(('parcours', titre)):
            self.rapport.signaler('parcours', 'mineur', module, titre, jour=self.horloge.jour, reponse=detail)

    def sonde(self, nom, rep, detail=''):
        refusee = rep.status_code >= 400
        self.rapport.sonde(nom, self.horloge.jour, refusee, detail or f'{rep.status_code}')
        return refusee

    # ── boucle principale ─────────────────────────────────────────────────
    def jouer(self):
        debut_reel = time.perf_counter()
        with self.horloge.active():
            self._etape('Préparation (septembre)', self.preparer)
            jour = DEBUT
            while jour <= self.jusqu_au:
                if jour.weekday() != 6:
                    self.horloge.avancer_a(jour)
                    self._journee(jour)
                jour += timedelta(days=1)
        self.duree = time.perf_counter() - debut_reel
        return self.rapport

    def _etape(self, nom, fonction, *args):
        debut = time.perf_counter()
        self.log(f'  · {self.horloge.jour} — {nom}')
        try:
            fonction(*args)
        except Exception as exc:  # noqa: BLE001 — une étape qui casse ne doit pas arrêter l'année
            import traceback
            self.rapport.signaler('serveur', 'bloquant', 'simulation', f'Étape interrompue : {nom} — {exc!r}'[:160],
                                  jour=self.horloge.jour, reponse=traceback.format_exc())
        self.rapport.phase(nom, time.perf_counter() - debut)

    def _journee(self, jour):
        if jour.weekday() == 0:
            self._lundi(jour)
        if jour.weekday() == 4:
            self._vendredi(jour)
        # Paie le 25 (le 24 quand le 25 tombe un dimanche).
        if jour.day == 25 or (jour.day == 24 and jour.weekday() == 5):
            self._etape(f'Paie {jour:%Y-%m}', self.paie_du_mois, f'{jour:%Y-%m}')
        if jour.day == 15:
            self._etape('Opérations manuelles', self.operations_manuelles)
        # Un événement peut en programmer d'autres le jour même : on vide la file jusqu'au bout.
        while self.agenda.get(jour):
            action, args = self.agenda[jour].pop(0)
            self._etape(action.__name__.replace('_', ' '), action, *args)
        self.agenda.pop(jour, None)
        lendemain = jour + timedelta(days=1)
        if lendemain.month != jour.month or lendemain > self.jusqu_au:
            self._etape(f'Contrôles fin {jour:%Y-%m}', self.controles.tout)

    def _lundi(self, jour):
        semaine = jour + timedelta(weeks=1)
        if semaine in SEMAINES_S1:
            self._etape(f'Séances de la semaine du {semaine}', self.creer_semaine, 1, semaine)
        elif semaine in SEMAINES_S2:
            self._etape(f'Séances de la semaine du {semaine}', self.creer_semaine, 2, semaine)

    def _vendredi(self, jour):
        if jour >= RENTREE:
            self._etape('Carburant', self.carburant)
            self._etape('Lectures de la semaine', self.lectures)

    # ══ Préparation ═══════════════════════════════════════════════════════
    def preparer(self):
        from core.models import AnneeAcademique
        self.annee = AnneeAcademique.objects.get(libelle=self.LIBELLE)
        self._referentiel()
        self._personnel()
        self._comptes()
        self._affectations()
        self._grilles()
        self._tarifs()
        self._logistique()
        self._programmer_annee()

    def _referentiel(self):
        from core.models import Classe, ElementConstitutif, Filiere, Parcours, Portail, UniteEnseignement
        p = self.acteur('parametres')
        parcours = {pa.code: pa for pa in Parcours.objects.all()}
        for fil in Filiere.objects.all():
            for code in ('M1', 'M2'):
                if not Classe.objects.filter(annee=self.annee, parcours=parcours[code], filiere=fil).exists():
                    p.post('/api/core/classes/', {'annee': self.annee.pk, 'parcours': parcours[code].pk,
                                                  'filiere': fil.pk}, geste='Créer une classe de master')
        # Programme : 6 EC par semestre (2 UE × 3 EC), du S1 au S10.
        rattachements = [(po, ('S1', 'S2')) for po in Portail.objects.all()]
        rattachements += [(fil, tuple(f'S{i}' for i in range(3, 11))) for fil in Filiere.objects.all()]
        for cible, semestres in rattachements:
            est_portail = isinstance(cible, Portail)
            deps = self._departements_de(cible)
            themes = THEMES.get(cible.code) or sum((THEMES[f.code] for f in cible.filieres.all()), ())
            for semestre in semestres:
                filtre = {'portail': cible} if est_portail else {'filiere': cible}
                existants = ElementConstitutif.objects.filter(ue__semestre=semestre, **{f'ue__{k}': v for k, v in filtre.items()}).count()
                k = UniteEnseignement.objects.filter(semestre=semestre, **filtre).count()
                while existants < 6:
                    k += 1
                    code_ue = f'UE-{cible.code}-{semestre}-{k}'
                    rep = p.post('/api/core/ues/', {'code': code_ue, 'libelle': f'{self.rng.choice(themes)} {k}',
                                                    'semestre': semestre,
                                                    ('portail' if est_portail else 'filiere'): cible.pk},
                                 geste='Créer une UE')
                    if not ok(rep):
                        break
                    ue = donnees(rep)['id']
                    for j in range(1, 4):
                        credits = self.rng.choice((2, 3, 3, 4))
                        p.post('/api/core/ecs/', {
                            'code': f'{cible.code}{semestre[1:]}{k}{j}', 'libelle': self.rng.choice(themes),
                            'ue': ue, 'credits': credits, 'departement': self.rng.choice(deps).pk,
                            'heures_cm': credits * 6, 'heures_td': credits * 4, 'heures_tp': credits * 2,
                        }, geste='Créer un EC')
                        existants += 1
        for ec in ElementConstitutif.objects.select_related('ue'):
            self.credits_ec[ec.pk] = ec.credits
            self.semestre_ec[ec.pk] = ec.ue.semestre
        self.rapport.compter('EC au programme', len(self.credits_ec))

    @staticmethod
    def _departements_de(cible):
        from core.models import Departement, Portail
        if isinstance(cible, Portail):
            return list(Departement.objects.filter(filieres__portail=cible).distinct())
        return [cible.departement]

    def _personnel(self):
        from core.models import Departement, ElementConstitutif, Enseignant
        rh = self.acteur('rh_responsable')
        p = self.acteur('parametres')
        self.enseignants = defaultdict(list)  # departement_id → [(id, type)]
        # Les chefs posés par seed_socle n'ont pas de contrat : la RH leur en fait un.
        for ens in Enseignant.objects.select_related('personne'):
            rh.post('/api/rh/contrats/', {'personne': ens.pk, 'type': 'permanent', 'date_debut': '2018-10-01',
                                          'salaire_mensuel': '950000'}, geste='Contrat d’un chef de département')
            self.enseignants[ens.departement_id].append((ens.pk, 'permanent'))
        for dep in Departement.objects.all():
            n_ec = ElementConstitutif.objects.filter(departement=dep).count()
            besoin = max(3, math.ceil(n_ec / 6)) - len(self.enseignants[dep.pk])
            for i in range(besoin):
                vacataire = i % 4 == 3
                s2_seulement = vacataire and i % 8 == 7
                ident = self.pop.identite(28, 64, 'uccb.cg', DEBUT)
                contrat = ({'type': 'vacataire', 'date_debut': '2027-01-04' if s2_seulement else '2026-10-01',
                            'date_fin': '2027-07-31', 'taux_horaire': str(self.rng.choice((8000, 10000, 12000, 15000)))}
                           if vacataire else
                           {'type': 'permanent', 'date_debut': f'{self.rng.randint(2012, 2026)}-09-01',
                            'salaire_mensuel': str(self.rng.randrange(450_000, 900_000, 25_000))})
                rep = rh.post('/api/rh/enseignants/', {
                    'personne': {'nom': ident.nom, 'prenom': ident.prenom, 'genre': ident.genre,
                                 'date_naissance': ident.date_naissance.isoformat(), 'email': ident.email},
                    'departement': dep.pk, 'grade': self.rng.choice(('Docteur', 'Docteur', 'Ingénieur', 'Professeur')),
                    'contrat': contrat}, geste='Recruter un enseignant')
                if ok(rep):
                    eid = donnees(rep)['id']
                    self.enseignants[dep.pk].append((eid, 'vacataire_s2' if s2_seulement else
                                                     ('vacataire' if vacataire else 'permanent')))
                    if vacataire:
                        self.vacataires.add(eid)
            # Chef et responsables de filière.
            permanents = [e for e, t in self.enseignants[dep.pk] if t == 'permanent']
            if dep.chef_id is None and permanents:
                p.patch(f'/api/core/departements/{dep.pk}/', {'chef': permanents[0]}, geste='Nommer un chef de département')
            for k, fil in enumerate(dep.filieres.all()):
                if permanents:
                    p.patch(f'/api/core/filieres/{fil.pk}/', {'responsable': permanents[(k + 1) % len(permanents)]},
                            geste='Nommer un responsable de filière')
        self.rapport.compter('enseignants', sum(len(v) for v in self.enseignants.values()))
        # Personnel administratif et technique.
        self.chauffeurs = []
        fonctions = ['chauffeur'] * 6 + ['gardien'] * 8 + ['menage'] * 10 + ['technicien'] * 6 + ['cuisinier'] * 4 + ['autre'] * 5
        for i, fonction in enumerate(fonctions):
            ident = self.pop.identite(22, 60, 'uccb.cg', DEBUT)
            fin_contrat = '2027-03-15' if (fonction == 'chauffeur' and i == 5) else None
            corps = {'personne': {'nom': ident.nom, 'prenom': ident.prenom, 'genre': ident.genre,
                                  'date_naissance': ident.date_naissance.isoformat()},
                     'fonction': fonction, 'lieu_travail': 'Campus',
                     'contrat': {'type': 'permanent', 'date_debut': f'{self.rng.randint(2010, 2026)}-09-01',
                                 'date_fin': fin_contrat, 'salaire_mensuel': str(self.rng.randrange(120_000, 300_000, 5_000))}}
            if fonction == 'autre':
                corps['fonction_autre'] = self.rng.choice(('Bibliothécaire', 'Secrétaire', 'Infirmier', 'Comptable'))
            rep = rh.post('/api/rh/employes/', corps, geste='Recruter un employé')
            if ok(rep) and fonction == 'chauffeur':
                self.chauffeurs.append(donnees(rep)['id'])
        self.chauffeur_contrat_court = self.chauffeurs[5] if len(self.chauffeurs) > 5 else None
        # Un chauffeur recruté sans contrat (pour la sonde d'affectation).
        ident = self.pop.identite(25, 50, 'uccb.cg', DEBUT)
        rep = rh.post('/api/rh/employes/', {'personne': {'nom': ident.nom, 'prenom': ident.prenom, 'genre': ident.genre},
                                            'fonction': 'chauffeur'}, geste='Recruter un chauffeur sans contrat')
        self.chauffeur_sans_contrat = donnees(rep)['id'] if ok(rep) else None
        self.rapport.compter('employés', len(fonctions) + 1)

    def _comptes(self):
        from core.models import Departement, Faculte
        p = self.acteur('parametres')
        fse = Faculte.objects.get(code='FSE')
        p.post('/api/core/utilisateurs/', {'username': 'scolarite_faculte_fse', 'password': self._mdp(),
                                           'groupes': ['scolarite_faculte'], 'faculte_rattachee_id': fse.pk},
               geste='Créer le compte de la faculté FSE')
        info = Departement.objects.get(libelle='Informatique')
        vacataires_info = [e for e, t in self.enseignants[info.pk] if t == 'vacataire']
        permanents_info = [e for e, t in self.enseignants[info.pk] if t == 'permanent']
        self.id_enseignant = vacataires_info[0] if vacataires_info else permanents_info[-1]
        self.id_referent = permanents_info[-1]
        for username, personne in (('enseignant', self.id_enseignant), ('referent', self.id_referent)):
            p.post('/api/core/utilisateurs/', {'username': username, 'password': self._mdp(), 'groupes': [],
                                               'personne_id': personne}, geste=f'Créer le compte {username}')

    @staticmethod
    def _mdp():
        from core.management.commands.seed_socle import MOT_DE_PASSE_DEMO
        return MOT_DE_PASSE_DEMO

    def acteur_edt(self, classe):
        """Qui pose l'EDT d'une classe : le chef d'Informatique pour ses filières, le référent pour les L1
        MIP et BCG, le responsable EDT pour le reste."""
        if classe.filiere_id and classe.filiere.departement.libelle == 'Informatique':
            return self.acteur('chef')
        if classe.portail_id and classe.portail.code in ('MIP', 'BCG'):
            return self.acteur('referent')
        return self.acteur('edt_responsable')

    def acteur_faculte(self, classe):
        faculte = classe.portail.faculte if classe.portail_id else classe.filiere.departement.faculte
        return self.acteur('scolarite_faculte_fse' if faculte.code == 'FSE' else 'scolarite_faculte')

    def _classes(self, annee=None):
        from core.models import Classe
        return list(Classe.objects.filter(annee=annee or self.annee)
                    .select_related('parcours', 'portail__faculte', 'filiere__departement__faculte', 'filiere__portail'))

    def _affectations(self):
        from core.models import Classe
        edt = self.acteur('edt_responsable')
        # Le référent des L1 MIP et BCG (périmètre EDT sur ces classes).
        l1 = list(Classe.objects.filter(annee=self.annee, portail__code__in=('MIP', 'BCG')).values_list('pk', flat=True))
        edt.post('/api/edt/referents/', {'enseignant': self.id_referent, 'classes': l1}, geste='Nommer le référent des L1')
        charge = defaultdict(int)
        for classe in self._classes():
            acteur = self.acteur_edt(classe)
            for ec in classe.ecs_au_programme():
                pair = ec.ue.numero_semestre % 2 == 0
                candidats = [(e, t) for e, t in self.enseignants[ec.departement_id]
                             if t != 'vacataire_s2' or pair]
                hors_departement = False
                if classe.portail_id and classe.portail.code == 'ECO' and ec.departement.libelle == 'Économie' \
                        and not self.deja_note('hors_departement'):
                    # Un cours confié hors département (un enseignant de Gestion en L1 ECO).
                    gestion = [d for d in self.enseignants if d != ec.departement_id]
                    autres = [(e, t) for d in gestion for e, t in self.enseignants[d] if t == 'permanent']
                    if autres:
                        candidats, hors_departement = autres[:1], True
                enseignant = min(candidats, key=lambda c: (charge[c[0]] + (3 if c[1] != 'permanent' else 0), c[0]))[0]
                rep = acteur.post('/api/edt/affectations/', {
                    'ec': ec.pk, 'classe': classe.pk, 'enseignant': enseignant, 'type_seance': None,
                    'heures_prevues': ec.credits * 12, 'hors_departement': hors_departement,
                }, geste='Affecter un EC à un enseignant')
                if ok(rep):
                    self.cours[(ec.pk, classe.pk)] = enseignant
                    charge[enseignant] += ec.credits
        self.rapport.compter('affectations EC', len(self.cours))

    def _grilles(self):
        for periode, semaines in ((1, SEMAINES_S1), (2, SEMAINES_S2)):
            cours = [planificateur.Cours(ec, classe, ens, planificateur.creneaux_par_type(self.credits_ec[ec]))
                     for (ec, classe), ens in self.cours.items()
                     if int(self.semestre_ec[ec][1:]) % 2 == (1 if periode == 1 else 0)]
            grille = planificateur.planifier(cours, len(semaines), self.rng)
            self.grilles[periode] = grille
            if grille.non_places:
                self.rapport.signaler('incoherence', 'mineur', 'simulation',
                                      f'Planificateur : {len(grille.non_places)} cours sans assez de créneaux (P{periode})',
                                      jour=self.horloge.jour)

    def _tarifs(self, annee=None):
        from core.models import Parcours
        p = self.acteur('parametres')
        for pa in Parcours.objects.filter(type_parcours__in=('Licence', 'Master')):
            if pa.code in TARIFS:
                p.post('/api/finance/tarifs/', {'annee': (annee or self.annee).pk, 'parcours': pa.pk,
                                                'montant': str(TARIFS[pa.code]), 'nombre_mensualites': 10},
                       geste='Poser un tarif')

    def _logistique(self):
        lo = self.acteur('logistique_responsable')
        self.bus, self.trajets = [], []
        for i in range(1, 7):
            rep = lo.post('/api/logistique/bus/', {'numero': f'BUS-{i:02d}', 'plaque': f'{1000 + i * 37} BZ {i}',
                                                   'capacite': self.rng.choice((30, 45, 60))}, geste='Ajouter un bus')
            if ok(rep):
                self.bus.append(donnees(rep)['id'])
        lignes = [('Ligne Nord', 'Talangaï', 'Campus', '06:30', '07:30'), ('Ligne Sud', 'Makélékélé', 'Campus', '06:15', '07:20'),
                  ('Ligne Est', 'Ouenzé', 'Campus', '06:40', '07:35'), ('Ligne Ouest', 'Mfilou', 'Campus', '06:20', '07:25'),
                  ('Ligne Centre', 'Poto-Poto', 'Campus', '06:50', '07:40'), ('Navette soir', 'Campus', 'Centre-ville', '16:45', '17:40')]
        for nom, depart, destination, h1, h2 in lignes:
            rep = lo.post('/api/logistique/trajets/', {'nom': nom, 'depart': depart, 'destination': destination,
                                                       'heure_depart': h1, 'heure_arrivee': h2}, geste='Créer un trajet')
            if ok(rep):
                self.trajets.append(donnees(rep)['id'])
        self.affectations_bus = {}
        for bus, chauffeur, trajet in zip(self.bus, self.chauffeurs, self.trajets):
            rep = lo.post('/api/logistique/affectations/', {'bus': bus, 'chauffeur': chauffeur, 'trajet': trajet,
                                                            'date_debut': '2026-10-01'}, geste='Affecter un chauffeur')
            if ok(rep):
                self.affectations_bus[bus] = donnees(rep)['id']

    def _programmer_annee(self):
        jours_rentree = [RENTREE + timedelta(days=i) for i in range(21) if (RENTREE + timedelta(days=i)).weekday() != 6]
        cibles = self._repartition()
        self.rng.shuffle(cibles)
        for i, (classe, niveau) in enumerate(cibles):
            self.programmer(jours_rentree[i * len(jours_rentree) // len(cibles)], self.inscrire, classe, niveau)
        self.programmer(date(2026, 10, 22), self.apres_rentree)
        # Sondes de droits et de règles, au fil de l'année.
        self.programmer(date(2026, 10, 5), self.sondes_debut)
        self.programmer(date(2026, 11, 3), self.sondes_finance)
        self.programmer(date(2026, 11, 20), self.sonde_archivage_premature)
        self.programmer(date(2026, 12, 1), self.sondes_etudiant)
        # Logistique : entretiens, panne, contrat de chauffeur échu puis renouvelé.
        for jour in (date(2026, 12, 15), date(2027, 3, 15), date(2027, 6, 15)):
            self.programmer(jour, self.entretiens)
        self.programmer(date(2027, 1, 20), self.panne_bus)
        self.programmer(date(2027, 2, 8), self.reparation_bus)
        self.programmer(date(2027, 4, 1), self.renouveler_chauffeur)
        # Scolarité : S1 en février, S2 et rattrapage en juillet, clôture fin juillet.
        jours_notes = [date(2027, 2, 1) + timedelta(days=i) for i in range(11) if (date(2027, 2, 1) + timedelta(days=i)).weekday() != 6]
        self.programmer(jours_notes[0], self.saisir_notes_periode, 1, jours_notes)
        self.programmer(date(2027, 2, 15), self.deliberer_periode, 1)
        self.programmer(date(2027, 2, 16), self.sonde_saisie_apres_deliberation)
        self.programmer(date(2027, 2, 17), self.releves, 1)
        self.programmer(date(2027, 2, 18), self.confirmer_vacations, 1)
        self.programmer(date(2027, 2, 26), self.payer_vacations)
        self.programmer(date(2027, 3, 1), self.sonde_retrait_vacation_payee)
        jours_notes2 = [date(2027, 7, 1) + timedelta(days=i) for i in range(7) if (date(2027, 7, 1) + timedelta(days=i)).weekday() != 6]
        self.programmer(jours_notes2[0], self.saisir_notes_periode, 2, jours_notes2)
        self.programmer(date(2027, 7, 9), self.deliberer_periode, 2)
        self.programmer(date(2027, 7, 13), self.rattrapage)
        self.programmer(date(2027, 7, 16), self.confirmer_vacations, 2)
        self.programmer(date(2027, 7, 21), self.payer_vacations)
        self.programmer(date(2027, 7, 26), self.preparer_annee_suivante)
        self.programmer(date(2027, 7, 27), self.promotions)
        self.programmer(date(2027, 7, 29), self.attestations)
        self.programmer(date(2027, 7, 30), self.archiver)
        self.programmer(date(2027, 7, 31), self.sondes_annee_archivee)

    def _repartition(self):
        classes = self._classes()
        cibles = []
        for niveau, part in PARTS.items():
            du_niveau = [c for c in classes if c.parcours.code == niveau]
            n = round(self.effectif * part)
            if niveau == 'L1':
                for c in du_niveau:
                    cibles += [(c.pk, niveau)] * round(n * PARTS_PORTAIL.get(c.portail.code, 0.3))
            else:
                for k in range(n):
                    cibles.append((du_niveau[k % len(du_niveau)].pk, niveau))
        return cibles

    # ══ Rentrée ═══════════════════════════════════════════════════════════
    def inscrire(self, classe_id, niveau):
        age_min, age_max = AGES[niveau]
        ident = self.pop.identite(age_min, age_max, 'etu.uccb.cg', RENTREE)
        rep = self.acteur('scolarite_secretariat').post('/api/scolarite/etudiants/', {
            'personne': {'nom': ident.nom, 'prenom': ident.prenom, 'genre': ident.genre, 'email': ident.email,
                         'date_naissance': ident.date_naissance.isoformat(), 'lieu_naissance': ident.lieu_naissance},
            'classe': classe_id, 'date_inscription': self.horloge.jour.isoformat(),
        }, geste='Inscrire un nouvel étudiant')
        if not ok(rep):
            return
        fiche = donnees(rep)
        inscription = fiche['inscriptions'][0]['id'] if fiche.get('inscriptions') else None
        self.etudiants[fiche['id']] = {'inscription': inscription, 'classe': classe_id, 'niveau': niveau,
                                       'payeur': self.pop.profil_payeur(), 'scolaire': self.pop.niveau_scolaire(),
                                       'abandon': False, 'inscrit_le': self.horloge.jour}
        self.rapport.compter('étudiants inscrits')
        self._premier_paiement(fiche['id'])

    def _premier_paiement(self, etudiant_id):
        from finance.models import FraisScolarite
        e = self.etudiants[etudiant_id]
        dossier = FraisScolarite.objects.filter(inscription_id=e['inscription']).first()
        if dossier is None:
            self.rapport.signaler('incoherence', 'bloquant', 'finance', 'Inscription sans dossier de frais',
                                  jour=self.horloge.jour, reponse={'inscription': e['inscription']})
            return
        e['dossier'] = dossier.pk
        if e['payeur'] == 'boursier':
            self.ecart_parcours('finance', 'Pas de geste « bourse » : la bourse passe par un ajustement du montant dû')
            self.acteur('finance_responsable').post(f'/api/finance/frais/{dossier.pk}/ajuster/',
                                                    {'montant': str(dossier.montant_du / 2)}, geste='Bourse 50 % (ajuster)')
        rep = self.acteur('finance_utilisateur').get(f'/api/finance/frais/{dossier.pk}/', geste='Ouvrir un dossier de frais')
        if not ok(rep):
            return
        echeances = donnees(rep)['echeances']
        self._planifier_paiements(etudiant_id, echeances)

    def _planifier_paiements(self, etudiant_id, echeances):
        e, rng = self.etudiants[etudiant_id], self.rng
        profil = e['payeur']
        plan = []
        for i, ech in enumerate(echeances):
            limite = date.fromisoformat(str(ech['date_limite']))
            montant = float(ech['montant'])
            if i == 0 and profil != 'retard':
                plan.append((self.horloge.jour, montant))
            elif profil in ('ponctuel', 'boursier'):
                plan.append((limite - timedelta(days=rng.randint(0, 9)), montant))
            elif profil == 'retard':
                plan.append((limite + timedelta(days=rng.randint(15, 60)), montant))
            elif profil == 'gros_versements':
                if i % 3 == 1:
                    groupe = sum(float(x['montant']) for x in echeances[i:i + 3])
                    plan.append((limite - timedelta(days=rng.randint(0, 6)), groupe))
            elif profil == 'mauvais' and rng.random() < 0.25:
                plan.append((limite + timedelta(days=rng.randint(30, 120)), montant))
        for jour, montant in plan:
            if jour <= FIN:
                self.programmer(max(jour, self.horloge.jour), self.encaisser, etudiant_id, round(montant, 2))

    def apres_rentree(self):
        from core.models import Classe
        from scolarite.models import Inscription
        p = self.acteur('parametres')
        l1_mip = Classe.objects.get(annee=self.annee, portail__code='MIP')
        insc = Inscription.objects.filter(classe=l1_mip).order_by('pk').first()
        if insc:
            p.post('/api/core/utilisateurs/', {'username': 'etudiant', 'password': self._mdp(), 'groupes': [],
                                               'personne_id': insc.etudiant_id}, geste='Créer le compte étudiant')
        # Quelques abandons dans l'année (~3 %).
        for etudiant_id in self.rng.sample(list(self.etudiants), k=max(1, len(self.etudiants) * 3 // 100)):
            jour = date(2026, 11, 2) + timedelta(days=self.rng.randint(0, 150))
            self.programmer(jour, self.abandon, etudiant_id)
        self.rapport.compter('classes', Classe.objects.filter(annee=self.annee).count())

    def abandon(self, etudiant_id):
        rep = self.acteur('scolarite_secretariat').post(f'/api/scolarite/etudiants/{etudiant_id}/statut/',
                                                        {'statut': 'abandonne'}, geste='Déclarer un abandon')
        if ok(rep):
            self.etudiants[etudiant_id]['abandon'] = True
            self.rapport.compter('abandons')

    # ══ Finance ═══════════════════════════════════════════════════════════
    def encaisser(self, etudiant_id, montant):
        from finance.models import FraisScolarite
        e = self.etudiants.get(etudiant_id)
        if not e or e['abandon'] or 'dossier' not in e:
            return
        reste = float(FraisScolarite.objects.get(pk=e['dossier']).reste)
        montant = round(min(montant, reste), 2)
        if montant <= 0:
            return
        mode = self.rng.choices(('especes', 'mobile_money', 'virement', 'cheque'), (50, 35, 10, 5))[0]
        corps = {'montant': f'{montant:.2f}', 'mode': mode, 'reference': f'R{self.rng.randint(10000, 99999)}'
                 if mode != 'especes' else ''}
        caisse = self.acteur('finance_utilisateur')
        rep = caisse.post(f"/api/finance/frais/{e['dossier']}/paiements/", corps, geste='Encaisser des frais')
        if ok(rep):
            self.rapport.compter('encaissements')
            if self.rng.random() < 0.004:  # erreur de caisse : annulée puis ressaisie
                pid = donnees(rep)['paiement']['id']
                self.acteur('finance_responsable').post(f'/api/finance/paiements/{pid}/annuler/',
                                                        {'motif': 'Erreur de saisie du montant'},
                                                        geste='Annuler un encaissement')
                caisse.post(f"/api/finance/frais/{e['dossier']}/paiements/", corps, geste='Ressaisir un encaissement')
                self.rapport.compter('encaissements annulés')

    def paie_du_mois(self, mois):
        resp = self.acteur('finance_responsable')
        rep = resp.post('/api/finance/paie/generer/', {'mois': mois}, geste='Générer la paie du mois')
        if not ok(rep):
            return
        lignes = resp.tout('/api/finance/paie/', {'mois': mois, 'origine': 'salaire', 'statut': 'en_attente'},
                           geste='Lister la paie du mois')
        for ligne in lignes:
            if self.rng.random() < 0.02:
                resp.post(f"/api/finance/paie/{ligne['id']}/ajuster/", {'montant': f"{ligne['montant_du'] * 0.9:.2f}"},
                          geste='Ajuster un salaire (absence)')
                ligne['reste'] = round(ligne['montant_du'] * 0.9, 2)
            montant = ligne['reste']
            if self.rng.random() < 0.01:
                moitie = round(montant / 2, 2)
                resp.post(f"/api/finance/paie/{ligne['id']}/paiements/", {'montant': f'{moitie:.2f}', 'mode': 'virement'},
                          geste='Payer un salaire (acompte)')
                self.programmer(self.horloge.jour + timedelta(days=3), self.solder_paie, ligne['id'])
                continue
            resp.post(f"/api/finance/paie/{ligne['id']}/paiements/", {'montant': f'{montant:.2f}', 'mode': 'virement'},
                      geste='Payer un salaire')
            self.rapport.compter('salaires payés')

    def solder_paie(self, paie_id):
        from finance.models import Paie
        reste = Paie.objects.get(pk=paie_id)
        reste = reste.montant_du - reste.montant_paye
        if reste > 0:
            self.acteur('finance_responsable').post(f'/api/finance/paie/{paie_id}/paiements/',
                                                    {'montant': f'{reste:.2f}', 'mode': 'virement'}, geste='Solder un salaire')

    def operations_manuelles(self):
        resp = self.acteur('finance_responsable')
        resp.post('/api/finance/operations/', {'libelle': 'Subvention de fonctionnement',
                                               'montant': str(self.rng.randrange(2_000_000, 5_000_000, 50_000))},
                  geste='Saisir une recette')
        corps = {'libelle': 'Fournitures de bureau', 'montant': str(-self.rng.randrange(150_000, 400_000, 5_000))}
        rep = resp.post('/api/finance/operations/', corps, geste='Saisir une dépense')
        if ok(rep) and self.rng.random() < 0.3:  # doublon saisi puis annulé
            doublon = resp.post('/api/finance/operations/', corps, geste='Saisir une dépense (doublon)')
            if ok(doublon):
                resp.post(f"/api/finance/operations/{donnees(doublon)['id']}/annuler/", {'motif': 'Doublon'},
                          geste='Annuler une opération')

    def carburant(self):
        from logistique.models import Bus
        resp = self.acteur('finance_responsable')
        for bus in Bus.objects.filter(pk__in=self.bus, statut='actif'):
            resp.post('/api/finance/transports/', {'bus': bus.pk, 'type': 'carburant',
                                                   'montant': str(self.rng.randrange(35_000, 60_000, 500)),
                                                   'description': 'Plein hebdomadaire'}, geste='Dépense de carburant')

    def entretiens(self):
        resp = self.acteur('finance_responsable')
        for bus in self.bus:
            resp.post('/api/finance/transports/', {'bus': bus, 'type': 'entretien',
                                                   'montant': str(self.rng.randrange(80_000, 250_000, 1_000)),
                                                   'description': 'Vidange et révision'}, geste='Entretien de bus')

    # ══ EDT ═══════════════════════════════════════════════════════════════
    def creer_semaine(self, periode, lundi):
        from core.models import Classe
        grille = self.grilles[periode]
        classes = {c.pk: c for c in Classe.objects.filter(annee=self.annee).select_related('filiere__departement', 'portail')}
        par_acteur = defaultdict(list)
        for cr, jour, debut, fin, type_seance in planificateur.seances_de_la_semaine(grille.cours, lundi, FERIES):
            acteur = self.acteur_edt(classes[cr.classe])
            rep = acteur.post('/api/edt/seances/', {
                'ec': cr.ec, 'classe': cr.classe, 'enseignant': cr.enseignant, 'date_seance': jour.isoformat(),
                'heure_debut': debut.strftime('%H:%M'), 'heure_fin': fin.strftime('%H:%M'), 'type_seance': type_seance,
            }, geste='Créer une séance')
            if ok(rep):
                par_acteur[acteur.username].append(donnees(rep)['id'])
                self.seances_semaine[lundi].append((donnees(rep)['id'], cr, jour, acteur.username))
        for username, ids in par_acteur.items():
            acteur = self.acteur(username)
            rep = acteur.post('/api/edt/seances/publier_masse/', {'seance_ids': ids}, geste='Publier la semaine')
            if not ok(rep):
                for sid in ids:  # repli : séance par séance, pour isoler les refus
                    acteur.post(f'/api/edt/seances/{sid}/publier/', geste='Publier une séance')
            self.rapport.compter('séances publiées', len(ids))
        # Aléas de la semaine : annulations la veille, reports en fin de semaine.
        for sid, cr, jour, username in self.seances_semaine[lundi]:
            tirage = self.rng.random()
            if tirage < 0.02:
                self.programmer(jour - timedelta(days=1), self.annuler_seance, username, sid)
            elif tirage < 0.03:
                creneau = grille.creneau_libre(cr.classe, cr.enseignant)
                if creneau:
                    jour_r, indice = creneau
                    jour_report = lundi + timedelta(days=jour_r)
                    if jour_report > jour and jour_report not in FERIES:
                        self.programmer(jour - timedelta(days=1), self.reporter_seance, username, sid, jour_report, indice)

    def annuler_seance(self, username, sid):
        rep = self.acteur(username).patch(f'/api/edt/seances/{sid}/', {'statut': 'Annulée'}, geste='Annuler une séance')
        if ok(rep):
            self.rapport.compter('séances annulées')

    def reporter_seance(self, username, sid, jour, indice):
        debut, fin = planificateur.CRENEAUX[indice]
        rep = self.acteur(username).patch(f'/api/edt/seances/{sid}/reporter/', {
            'date_report': jour.isoformat(), 'heure_debut_report': debut.strftime('%H:%M'),
            'heure_fin_report': fin.strftime('%H:%M')}, geste='Reporter une séance')
        if ok(rep):
            self.rapport.compter('séances reportées')

    # ══ Scolarité ═════════════════════════════════════════════════════════
    def _semestres_periode(self, classe, periode):
        return [s for s in classe.semestres if int(s[1:]) % 2 == (1 if periode == 1 else 0)]

    def saisir_notes_periode(self, periode, jours):
        classes = self._classes()
        for i, classe in enumerate(classes):
            self.programmer(jours[i * len(jours) // len(classes)], self.saisir_notes_classe, classe.pk, periode)

    def saisir_notes_classe(self, classe_id, periode):
        from core.models import Classe
        classe = Classe.objects.select_related('parcours', 'portail__faculte', 'filiere__departement__faculte').get(pk=classe_id)
        fac = self.acteur_faculte(classe)
        semestres = self._semestres_periode(classe, periode)
        for ec in classe.ecs_au_programme().filter(ue__semestre__in=semestres):
            rep = fac.get('/api/scolarite/saisie/', {'classe': classe.pk, 'ec': ec.pk}, geste='Ouvrir la saisie des notes')
            if not ok(rep):
                continue
            difficulte = self.rng.uniform(-1.5, 1.0)
            lignes = []
            for l in donnees(rep)['lignes']:
                e = self.etudiants.get(l['etudiant'], {})
                niveau = e.get('scolaire', 11.0) + difficulte
                if self.rng.random() < 0.02:
                    lignes.append({'note_id': l['note_id'], 'absent': True})
                else:
                    lignes.append({'note_id': l['note_id'], 'devoir': self.pop.note(niveau),
                                   'session': self.pop.note(niveau)})
            if lignes:
                rep = fac.post('/api/scolarite/saisie/', {'notes': lignes}, geste='Enregistrer les notes d’un EC')
                if ok(rep):
                    self.rapport.compter('notes saisies', donnees(rep).get('enregistrees', 0))
                    if donnees(rep).get('erreurs'):
                        self.rapport.signaler('refus', 'majeur', 'scolarite', 'Saisie : lignes de notes refusées',
                                              jour=self.horloge.jour, profil=fac.username, url='/api/scolarite/saisie/',
                                              methode='POST', reponse=donnees(rep)['erreurs'])

    def deliberer_periode(self, periode):
        for classe in self._classes():
            fac = self.acteur_faculte(classe)
            for semestre in self._semestres_periode(classe, periode):
                apercu = fac.get('/api/scolarite/deliberation/', {'classe': classe.pk, 'semestre': semestre},
                                 geste='Aperçu de délibération')
                if ok(apercu) and donnees(apercu).get('ecs_non_saisis'):
                    self.rapport.signaler('incoherence', 'mineur', 'scolarite', 'EC non saisis au moment de délibérer',
                                          jour=self.horloge.jour, reponse={'classe': classe.libelle, 'semestre': semestre,
                                                                           'ecs_non_saisis': donnees(apercu)['ecs_non_saisis']})
                rep = fac.post('/api/scolarite/deliberation/', {'classe': classe.pk, 'semestre': semestre},
                               geste='Délibérer un semestre')
                if ok(rep):
                    self.rapport.compter('délibérations')
                    self.controles.resultats(classe.pk, semestre)
            fac.get('/api/scolarite/deliberation/excel/', {'classe': classe.pk, 'semestre': self._semestres_periode(classe, periode)[0]},
                    geste='Exporter la délibération (Excel)')

    def releves(self, periode):
        from scolarite.models import Inscription
        sec = self.acteur('scolarite_secretariat')
        for insc in Inscription.objects.filter(annee=self.annee, statut='active').order_by('?')[:25]:
            semestre = self._semestres_periode(insc.classe, periode)[0]
            sec.get(f'/api/scolarite/etudiants/{insc.etudiant_id}/releve.pdf', {'semestre': semestre},
                    geste='Éditer un relevé de notes')
            self.rapport.compter('relevés émis')

    def rattrapage(self):
        """Rattrapage des ajournés : réouverture, notes SR pour les EC sous 10, nouvelle délibération."""
        for classe in self._classes():
            fac = self.acteur_faculte(classe)
            for semestre in classe.semestres:
                rep = fac.get('/api/scolarite/deliberation/', {'classe': classe.pk, 'semestre': semestre},
                              geste='Lire une délibération')
                if not ok(rep):
                    continue
                ajournes = [l for l in donnees(rep)['lignes'] if l['decision'] != 'ADMIS']
                if not ajournes:
                    continue
                fac.delete('/api/scolarite/deliberation/', {'classe': classe.pk, 'semestre': semestre},
                           geste='Rouvrir une délibération')
                par_ec = defaultdict(list)
                for l in ajournes:
                    for ue in l['ues']:
                        for ec in ue['ecs']:
                            if ec['absent'] or (ec['note'] is not None and float(ec['note']) < 10):
                                par_ec[ec['id']].append(l['etudiant'])
                for ec_id, etudiants in par_ec.items():
                    saisie = fac.get('/api/scolarite/saisie/', {'classe': classe.pk, 'ec': ec_id}, geste='Ouvrir la saisie SR')
                    if not ok(saisie):
                        continue
                    lignes = [{'note_id': x['note_id'], 'sr': self.pop.note(self.etudiants.get(x['etudiant'], {}).get('scolaire', 11) + 1)}
                              for x in donnees(saisie)['lignes'] if x['etudiant'] in etudiants]
                    if lignes:
                        fac.post('/api/scolarite/saisie/', {'notes': lignes}, geste='Saisir les notes de rattrapage')
                        self.rapport.compter('notes de rattrapage', len(lignes))
                rep = fac.post('/api/scolarite/deliberation/', {'classe': classe.pk, 'semestre': semestre},
                               geste='Délibérer après rattrapage')
                if ok(rep):
                    self.controles.resultats(classe.pk, semestre)

    def confirmer_vacations(self, periode):
        for username in ('scolarite_faculte', 'scolarite_faculte_fse'):
            fac = self.acteur(username)
            rep = fac.get('/api/rh/vacations/', {'annee': self.annee.pk}, geste='Lister les vacations')
            if not ok(rep):
                continue
            for ligne in donnees(rep):
                semestre = self.semestre_ec.get(ligne['ec'])
                if ligne['vacation'] or not semestre or int(semestre[1:]) % 2 != (1 if periode == 1 else 0):
                    continue
                if not ligne['confirmable']:
                    if ligne['motif_blocage']:
                        self.rapport.signaler('incoherence', 'majeur', 'rh', 'Vacation non confirmable',
                                              jour=self.horloge.jour, reponse={'ec': ligne['ec_code'],
                                                                               'motif': ligne['motif_blocage']})
                    continue
                corps = {} if ligne['terminee'] else {'motif': 'Séances annulées non rattrapées'}
                rep = fac.post(f"/api/rh/vacations/{ligne['affectation']}/confirmer/", corps, geste='Confirmer une vacation')
                if ok(rep):
                    self.rapport.compter('vacations confirmées')

    def payer_vacations(self):
        resp = self.acteur('finance_responsable')
        for ligne in resp.tout('/api/finance/paie/', {'origine': 'vacation', 'statut': 'en_attente'},
                               geste='Lister les vacations à payer'):
            rep = resp.post(f"/api/finance/paie/{ligne['id']}/paiements/", {'montant': f"{ligne['reste']:.2f}",
                                                                              'mode': 'virement'},
                            geste='Payer une vacation')
            if ok(rep):
                self.rapport.compter('vacations payées')

    # ══ Logistique ════════════════════════════════════════════════════════
    def panne_bus(self):
        if len(self.bus) > 3:
            self.acteur('logistique_responsable').post(f'/api/logistique/bus/{self.bus[3]}/statut/',
                                                       {'statut': 'maintenance'}, geste='Mettre un bus en maintenance')
            self.acteur('finance_responsable').post('/api/finance/transports/', {
                'bus': self.bus[3], 'type': 'reparation', 'montant': '1350000', 'description': 'Boîte de vitesses'},
                geste='Dépense de réparation')

    def reparation_bus(self):
        if len(self.bus) <= 3:
            return
        lo = self.acteur('logistique_responsable')
        lo.post(f'/api/logistique/bus/{self.bus[3]}/statut/', {'statut': 'actif'}, geste='Remettre un bus en service')
        dispo = lo.get('/api/logistique/chauffeurs/', geste='Chauffeurs disponibles')
        if ok(dispo) and donnees(dispo):
            lo.post('/api/logistique/affectations/', {'bus': self.bus[3], 'chauffeur': donnees(dispo)[0]['id'],
                                                      'trajet': self.trajets[3], 'date_debut': self.horloge.jour.isoformat()},
                    geste='Réaffecter un chauffeur')
        else:
            self.rapport.signaler('incoherence', 'mineur', 'logistique',
                                  'Aucun chauffeur disponible pour le bus réparé (son chauffeur reste affecté ailleurs ?)',
                                  jour=self.horloge.jour, reponse=donnees(dispo))

    def renouveler_chauffeur(self):
        if self.chauffeur_contrat_court:
            self.acteur('rh_responsable').post('/api/rh/contrats/', {
                'personne': self.chauffeur_contrat_court, 'type': 'permanent', 'date_debut': '2027-04-01',
                'salaire_mensuel': '180000'}, geste='Renouveler le contrat d’un chauffeur')

    # ══ Clôture ═══════════════════════════════════════════════════════════
    def preparer_annee_suivante(self):
        from core.models import AnneeAcademique, Filiere, Parcours, Portail
        p = self.acteur('parametres')
        rep = p.post('/api/core/annees/', {'libelle': self.LIBELLE_SUIVANTE, 'date_debut': '2027-10-01',
                                           'date_fin': '2028-07-31'}, geste='Créer l’année suivante')
        if not ok(rep):
            return
        suivante = donnees(rep)['id']
        p.post('/api/core/periodes/', {'annee': suivante, 'numero': 1, 'date_debut': '2027-10-01', 'date_fin': '2028-02-15'},
               geste='Créer la période 1')
        p.post('/api/core/periodes/', {'annee': suivante, 'numero': 2, 'date_debut': '2028-02-16', 'date_fin': '2028-07-31'},
               geste='Créer la période 2')
        parcours = {pa.code: pa.pk for pa in Parcours.objects.all()}
        for po in Portail.objects.all():
            p.post('/api/core/classes/', {'annee': suivante, 'parcours': parcours['L1'], 'portail': po.pk},
                   geste='Créer une classe de l’année suivante')
        for fil in Filiere.objects.all():
            for code in ('L2', 'L3', 'M1', 'M2'):
                p.post('/api/core/classes/', {'annee': suivante, 'parcours': parcours[code], 'filiere': fil.pk},
                       geste='Créer une classe de l’année suivante')
        self.annee_suivante = AnneeAcademique.objects.get(pk=suivante)
        self._tarifs(self.annee_suivante)

    def _classe_suivante(self, classe, niveau_cible, filiere=None):
        from core.models import Classe
        filtre = {'annee': self.annee_suivante, 'parcours__type_parcours': 'Master' if niveau_cible[0] == 'M' else 'Licence',
                  'parcours__niveau': int(niveau_cible[1])}
        if niveau_cible == 'L1':
            filtre['portail_id'] = classe.portail_id
        else:
            filtre['filiere_id'] = filiere or classe.filiere_id
        return Classe.objects.filter(**filtre).first()

    def promotions(self):
        sec = self.acteur('scolarite_secretariat')
        for classe in self._classes():
            fac = self.acteur_faculte(classe)
            niveau = classe.parcours.code
            route = '/api/scolarite/orientation/' if niveau == 'L1' else '/api/scolarite/promotion/'
            rep = fac.get(route, {'classe': classe.pk}, geste='Préparer la promotion')
            if not ok(rep):
                continue
            info = donnees(rep)
            admis, ajournes = [], []
            for e in info['etudiants']:
                if e['statut'] not in ('actif', 'active'):  # statut de l'inscription ou de l'étudiant
                    continue
                decisions = [r['decision'] for r in e['resultats']]
                (admis if len(decisions) == 2 and all(d == 'ADMIS' for d in decisions) else ajournes).append(e['etudiant'])
            if niveau == 'L1' and admis and info.get('filieres'):
                choix = {str(e): self.rng.choice(info['filieres'])['id'] for e in admis}
                r = fac.post(route, {'classe': classe.pk, 'choix': choix}, geste='Orienter les L1 admis')
                self._compter_promus(r)
            elif niveau in ('L2', 'M1') and admis:
                r = fac.post(route, {'classe': classe.pk, 'etudiants': admis}, geste='Promouvoir les admis')
                self._compter_promus(r)
            elif niveau in ('L3', 'M2'):
                for e in admis:
                    sec.post(f'/api/scolarite/etudiants/{e}/statut/', {'statut': 'diplome'}, geste='Déclarer un diplômé')
                    self.rapport.compter('diplômés')
                    if niveau == 'L3' and self.rng.random() < 0.4:
                        cible = self._classe_suivante(classe, 'M1')
                        if cible:
                            sec.post('/api/scolarite/inscriptions/', {'etudiant': e, 'classe': cible.pk,
                                                                      'type': 'reinscription'},
                                     geste='Inscrire un diplômé de L3 en M1')
            for e in ajournes:  # redoublement
                cible = self._classe_suivante(classe, niveau)
                if cible:
                    r = sec.post('/api/scolarite/inscriptions/', {'etudiant': e, 'classe': cible.pk, 'type': 'reinscription'},
                                 geste='Réinscrire un redoublant')
                    if ok(r):
                        self.rapport.compter('redoublants')
        self._verifier_inscriptions_closes()

    def _compter_promus(self, rep):
        if ok(rep):
            self.rapport.compter('promus', donnees(rep).get('promus', 0) if isinstance(donnees(rep).get('promus'), int)
                                 else len(donnees(rep).get('promus', [])))
            ignores = donnees(rep).get('ignores') or []
            if ignores:
                self.rapport.signaler('incoherence', 'mineur', 'scolarite', 'Admis ignorés à la promotion',
                                      jour=self.horloge.jour, reponse=ignores[:5])

    def _verifier_inscriptions_closes(self):
        from scolarite.models import Inscription
        restees = Inscription.objects.filter(annee=self.annee, statut='active',
                                             etudiant__inscriptions__annee=self.annee_suivante).distinct().count()
        if restees:
            self.rapport.signaler('incoherence', 'majeur', 'scolarite',
                                  'Redoublants : l’inscription de l’année écoulée reste « active » après la réinscription',
                                  jour=self.horloge.jour, reponse={'inscriptions': restees})

    def attestations(self):
        from scolarite.models import Inscription
        sec = self.acteur('scolarite_secretariat')
        for insc in Inscription.objects.filter(annee=self.annee).exclude(statut='abandonnee').order_by('?')[:30]:
            sec.get(f'/api/scolarite/etudiants/{insc.etudiant_id}/attestation.pdf', {'annee': self.annee.pk},
                    geste='Éditer une attestation')
            self.rapport.compter('attestations émises')

    def archiver(self):
        p = self.acteur('parametres')
        if getattr(self, 'annee_suivante', None):
            p.post(f'/api/core/annees/{self.annee_suivante.pk}/definir_en_cours/', geste='Passer à l’année suivante')
        p.patch(f'/api/core/annees/{self.annee.pk}/', {'statut': 'archivee', 'en_cours': False}, geste='Archiver l’année')

    # ══ Lectures (écrans consultés chaque semaine) ════════════════════════
    def lectures(self):
        lundi = self.horloge.jour - timedelta(days=4)
        fin = lundi + timedelta(days=6)
        lecteurs = [
            ('finance_responsable', '/api/finance/tableau-de-bord/', None),
            ('finance_utilisateur', '/api/finance/frais/', {'retard': 'true'}),
            ('finance_responsable', '/api/finance/operations/', None),
            ('rh_responsable', '/api/rh/tableau-de-bord/', None),
            ('rh_utilisateur', '/api/rh/vacations/', None),
            ('logistique_utilisateur', '/api/logistique/tableau-de-bord/', None),
            ('scolarite_secretariat', '/api/scolarite/etudiants/', None),
            ('edt_utilisateur', '/api/edt/seances/', {'date_debut': lundi.isoformat(), 'date_fin': fin.isoformat()}),
            ('edt_responsable', '/api/edt/enseignements/', None),
            ('parametres', '/api/core/audit/', None),
            ('admin', '/api/core/lanceur/', None),
            ('enseignant', '/api/edt/moi/planning/', {'date_debut': lundi.isoformat(), 'date_fin': fin.isoformat()}),
            ('enseignant', '/api/edt/moi/enseignements/', None),
            ('chef', '/api/edt/seances/', {'date_debut': lundi.isoformat(), 'date_fin': fin.isoformat()}),
        ]
        if 'etudiant' in self.acteurs or self.horloge.jour > date(2026, 10, 22):
            lecteurs += [('etudiant', '/api/scolarite/moi/planning/', {'date_debut': lundi.isoformat(), 'date_fin': fin.isoformat()}),
                         ('etudiant', '/api/scolarite/moi/frais/', None), ('etudiant', '/api/scolarite/moi/notes/', None)]
        for username, url, params in lecteurs:
            self.acteur(username).get(url, params, geste=f'Consulter {url}')

    # ══ Sondes négatives ══════════════════════════════════════════════════
    def sondes_debut(self):
        from core.models import Classe
        from edt.models import Seance
        hors = Classe.objects.filter(annee=self.annee, filiere__departement__libelle='Biologie').first()
        seance = Seance.objects.filter(classe=hors).first()
        if seance:
            rep = self.acteur('chef').patch(f'/api/edt/seances/{seance.pk}/', {'libelle': 'Modifié par le chef'},
                                            geste='Chef : modifier une séance d’un autre département', attendu='refus')
            self.sonde('Chef d’Informatique modifie une séance de Biologie', rep)
            ec = next(iter(k for k in self.cours if k[1] == hors.pk), None)
            if ec:
                rep = self.acteur('edt_utilisateur').post('/api/edt/seances/', {
                    'ec': ec[0], 'classe': hors.pk, 'enseignant': self.cours[ec], 'date_seance': '2026-10-17',
                    'heure_debut': '14:15', 'heure_fin': '16:15', 'type_seance': 'CM'},
                    geste='EDT lecture : créer une séance', attendu='refus')
                self.sonde('Utilisateur EDT (lecture) crée une séance', rep)
        if self.chauffeur_sans_contrat and self.bus:
            rep = self.acteur('logistique_responsable').post('/api/logistique/affectations/', {
                'bus': self.bus[-1], 'chauffeur': self.chauffeur_sans_contrat, 'trajet': self.trajets[-1],
                'date_debut': '2026-10-06'}, geste='Affecter un chauffeur sans contrat', attendu='refus')
            self.sonde('Affecter un chauffeur sans contrat', rep)
        permanent = next((e for d in self.enseignants.values() for e, t in d if t == 'permanent'), None)
        if permanent:
            rep = self.acteur('rh_responsable').post('/api/rh/contrats/', {
                'personne': permanent, 'type': 'permanent', 'date_debut': '2026-11-01', 'salaire_mensuel': '500000'},
                geste='Créer un contrat qui chevauche', attendu='refus')
            self.sonde('Contrat qui chevauche un contrat en cours', rep)

    def sondes_finance(self):
        from finance.models import FraisScolarite, Paie
        paie = Paie.objects.filter(origine='salaire', montant_paye=0).first() or Paie.objects.first()
        if paie:
            rep = self.acteur('finance_utilisateur').post(f'/api/finance/paie/{paie.pk}/paiements/',
                                                          {'montant': '1000', 'mode': 'especes'},
                                                          geste='Caisse : payer un salaire', attendu='refus')
            self.sonde('La caisse paie un salaire', rep)
        dossier = FraisScolarite.objects.filter(montant_paye__lt=models_f('montant_du')).first()
        if dossier:
            caisse = self.acteur('finance_utilisateur')
            rep = caisse.post(f'/api/finance/frais/{dossier.pk}/paiements/',
                              {'montant': f'{dossier.reste + 1000:.2f}', 'mode': 'especes'},
                              geste='Encaisser plus que le reste dû', attendu='refus')
            self.sonde('Encaisser plus que le reste dû', rep)
            demain = (self.horloge.jour + timedelta(days=1)).isoformat()
            rep = caisse.post(f'/api/finance/frais/{dossier.pk}/paiements/',
                              {'montant': '1000', 'mode': 'especes', 'date': demain},
                              geste='Encaisser à une date future', attendu='refus')
            self.sonde('Encaissement daté du lendemain', rep)
        rep = self.acteur('etudiant').get('/api/finance/frais/', geste='Étudiant : liste des frais', attendu='refus')
        self.sonde('Un étudiant lit la liste des frais de tous', rep)

    def sonde_archivage_premature(self):
        rep = self.acteur('parametres').patch(f'/api/core/annees/{self.annee.pk}/', {'statut': 'archivee', 'en_cours': False},
                                              geste='Archiver l’année avec des séances à venir', attendu='refus',
                                              gravite='bloquant')
        if not self.sonde('Archiver l’année en cours avec des séances à venir', rep):
            self.acteur('parametres').patch(f'/api/core/annees/{self.annee.pk}/', {'statut': 'active', 'en_cours': True},
                                            geste='Rétablir l’année archivée par erreur')

    def sondes_etudiant(self):
        etu = self.acteur('etudiant')
        autre = next((e for e in self.etudiants if e != etu.user.personne.pk), None)
        if autre:
            rep = etu.get(f'/api/scolarite/etudiants/{autre}/notes/', geste='Étudiant : notes d’un autre', attendu='refus')
            self.sonde('Un étudiant lit les notes d’un autre', rep)
        rep = self.acteur('enseignant').get('/api/scolarite/etudiants/', geste='Enseignant : liste des étudiants',
                                            attendu='refus')
        self.sonde('Un enseignant sans droit lit la liste des étudiants', rep)

    def sonde_saisie_apres_deliberation(self):
        from scolarite.models import Note, ResultatSemestre
        res = ResultatSemestre.objects.select_related('inscription__classe').first()
        if not res:
            return
        note = Note.objects.filter(inscription=res.inscription, ec__ue__semestre=res.semestre).first()
        fac = self.acteur_faculte(res.inscription.classe)
        rep = fac.post('/api/scolarite/saisie/', {'notes': [{'note_id': note.pk, 'session': 19}]},
                       geste='Modifier une note après délibération', attendu='refus')
        self.sonde('Modifier une note d’un semestre délibéré', rep)

    def sonde_retrait_vacation_payee(self):
        from finance.models import Paie
        paie = Paie.objects.filter(origine='vacation', montant_paye__gt=0).select_related('vacation').first()
        if not paie:
            return
        username = 'scolarite_faculte_fse' if paie.vacation.affectation.classe.filiere_id and \
            paie.vacation.affectation.classe.filiere.departement.faculte.code == 'FSE' else 'scolarite_faculte'
        rep = self.acteur(username).post(f'/api/rh/vacations/{paie.vacation.affectation_id}/retirer/',
                                         {'motif': 'Erreur'}, geste='Retirer une vacation payée', attendu='refus')
        self.sonde('Retirer une vacation déjà payée', rep)

    def sondes_annee_archivee(self):
        from scolarite.models import Note
        note = Note.objects.filter(inscription__annee=self.annee).select_related('inscription__classe').first()
        if note:
            fac = self.acteur_faculte(note.inscription.classe)
            rep = fac.post('/api/scolarite/saisie/', {'notes': [{'note_id': note.pk, 'devoir': 12}]},
                           geste='Saisir une note dans une année archivée', attendu='refus')
            self.sonde('Saisie de note dans une année archivée', rep)
        from core.models import Classe
        classe = Classe.objects.filter(annee=self.annee).first()
        ident = self.pop.identite(18, 22, 'etu.uccb.cg', date(2027, 7, 31))
        rep = self.acteur('scolarite_secretariat').post('/api/scolarite/etudiants/', {
            'personne': {'nom': ident.nom, 'prenom': ident.prenom, 'genre': ident.genre, 'email': ident.email,
                         'date_naissance': ident.date_naissance.isoformat()}, 'classe': classe.pk},
            geste='Inscrire dans une année archivée', attendu='refus')
        self.sonde('Inscription dans une année archivée', rep)


def models_f(champ):
    from django.db.models import F
    return F(champ)
