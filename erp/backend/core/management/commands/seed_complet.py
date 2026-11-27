"""Jeu de démonstration complet : seed_demo, puis tous les cas que l'application sait afficher.

seed_demo pose le socle et un parcours nominal par module. Cette commande y ajoute ce qui manquait
pour parcourir chaque écran (DEBUG seulement, idempotent) :

- Référentiel : programme de la FSE, des S2, S4, L3 (S5-S6) et M1 (S7) ; chefs de département,
  responsables de filière, vice-doyens.
- Personnes : étudiants de la FSE, de L3 et de M1 ; un étudiant suspendu, un abandon, un diplômé ;
  enseignants Professeur et Ingénieur ; employé sans contrat ; compte désactivé.
- Historique : année 2025-2026 archivée avec ses inscriptions terminées, notes, délibérations, frais soldés.
- Scolarité : notes de S2 en cours de saisie, rattrapages (SR), délibérations de la L1 BCG, de la
  L2 INFO et de la L1 ECO, attestations et relevés émis.
- EDT : semaine en cours confirmée, semaine suivante en brouillon, séance annulée, séance reportée,
  intervention hors département, documents pédagogiques.
- RH : contrats à venir et terminés, vacation confirmée avec heures retenues réduites, vacation retirée.
- Finance : tarifs 2025-2026 et 2027-2028, bourse (montant ajusté), échéancier adapté, paiement annulé,
  paie de novembre (ajustée, partielle), opérations et dépense annulées.
- Logistique : bus hors service, affectations passée, à venir et en alerte (chauffeur sans contrat).
- Journal d'audit : une trace pour chaque type d'action sensible.
"""
import io
import random
import unicodedata
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth.models import User
from django.core.files.base import ContentFile
from django.core.management import BaseCommand, CommandError, call_command
from django.db import transaction
from django.utils import timezone

from core.droits import definir_droits
from core.management.commands.seed_demo import PROFILS
from core.management.commands.seed_socle import MOT_DE_PASSE_DEMO
from core.models import (
    AnneeAcademique, Classe, Departement, ElementConstitutif, Employe, Enseignant, Etudiant, Faculte, Filiere,
    JournalAudit, Parcours, Personne, Portail, UniteEnseignement,
)
from core.models.acces import RattachementFaculte
from edt.management.commands.seed_edt import Command as SeedEdt
from edt.models import AffectationEC, DocumentPedagogique, ReferentClasse, Seance
from finance import frais, paie, paiements, transports
from finance.management.commands.seed_finance import Command as SeedFinance
from finance.models import DepenseTransport, FraisScolarite, Operation, Paie, PaiementEtudiant, PaiementPaie, Tarif
from logistique.models import AffectationTransport, Bus, Trajet
from rh import contrats as rh_contrats
from rh import vacations
from rh.management.commands.seed_rh import Command as SeedRh
from rh.models import Contrat, HistoriqueVacation, Vacation
from scolarite.inscriptions import inscrire
from scolarite.models import DocumentEmis, Inscription, Note
from scolarite.moteur import deliberation

ANNEE = '2026-2027'
ANNEE_PRECEDENTE = '2025-2026'

NOMS = ['Bakekolo', 'Diantsouka', 'Elenga', 'Itoua', 'Kaya', 'Koumba', 'Mabanza', 'Makaya', 'Mfoutou', 'Mouanda',
        'Ndinga', 'Ngakosso', 'Nianga', 'Obambi', 'Ondzé', 'Poaty', 'Sita', 'Taty', 'Yoka', 'Zola']
PRENOMS = [('Aurore', 'F'), ('Bertrand', 'M'), ('Cynthia', 'F'), ('Dieudonné', 'M'), ('Estelle', 'F'),
           ('Freddy', 'M'), ('Guelor', 'M'), ('Huguette', 'F'), ('Ismaël', 'M'), ('Jordy', 'M'),
           ('Kelly', 'F'), ('Lionel', 'M'), ('Mireille', 'F'), ('Nelly', 'F'), ('Olivier', 'M')]

# (code UE, libellé, semestre, portail ou None, filière ou None, [(code EC, libellé, crédits, département)])
PROGRAMME = [
    ('UE-MIP-S2-2', 'Physique 2', 'S2', 'MIP', None,
     [('PHYS2', 'Physique 2 : électricité', 3, 'Informatique')]),
    ('UE-BCG-S2-1', 'Sciences de la Terre et du vivant', 'S2', 'BCG', None,
     [('GEOL1', 'Géologie générale', 3, 'Biologie'), ('BIOVEG', 'Biologie végétale', 3, 'Biologie')]),
    ('UE-ECO-S1-1', 'Introduction à l’économie', 'S1', 'ECO', None,
     [('MICRO1', 'Microéconomie 1', 4, 'Économie'), ('MATHECO', 'Mathématiques pour économistes', 3, 'Économie'),
      ('COMPTA1', 'Comptabilité générale', 3, 'Gestion')]),
    ('UE-ECO-S2-1', 'Fondamentaux de l’analyse économique', 'S2', 'ECO', None,
     [('MACRO1', 'Macroéconomie 1', 4, 'Économie'), ('STAT1', 'Statistique descriptive', 3, 'Économie')]),
    ('UE-ECO-S3-1', 'Économie approfondie', 'S3', None, 'ECO',
     [('ECOMON', 'Économie monétaire', 4, 'Économie'), ('COMPTA2', 'Comptabilité analytique', 3, 'Gestion')]),
    ('UE-INFO-S4-1', 'Programmation avancée', 'S4', None, 'INFO',
     [('POO', 'Programmation orientée objet', 4, 'Informatique'), ('ALGO3', 'Algorithmique des graphes', 3,
                                                                    'Informatique')]),
    ('UE-INFO-S5-1', 'Génie logiciel', 'S5', None, 'INFO',
     [('GL', 'Génie logiciel', 4, 'Informatique'), ('IA', 'Intelligence artificielle', 3, 'Informatique')]),
    ('UE-INFO-S6-1', 'Projet de fin de licence', 'S6', None, 'INFO',
     [('PROJET', 'Projet tutoré', 6, 'Informatique')]),
    ('UE-INFO-S7-1', 'Ingénierie des données', 'S7', None, 'INFO',
     [('BIGDATA', 'Données massives', 4, 'Informatique'), ('SECU', 'Sécurité des systèmes', 3, 'Informatique')]),
]

# Semaine type de seed_edt : (jour, EC, attribut de classe, attribut d'enseignant, créneau, type).
SEMAINE_TYPE = [
    (0, 'ALGO1', 'l1_mip', 'mbemba', 'matin', 'CM'), (0, 'PROG1', 'l1_mip', 'nkounkou', 'aprem', 'TD'),
    (1, 'BDD', 'l2_info', 'mbemba', 'matin', 'CM'), (1, 'RES', 'l2_info', 'chef', 'aprem', 'CM'),
    (2, 'ARCHI1', 'l1_mip', 'mbemba', 'midi', 'CM'), (3, 'PROG1', 'l1_mip', 'nkounkou', 'matin', 'CM'),
    (3, 'BDD', 'l2_info', 'mbemba', 'aprem', 'TP'), (4, 'RES', 'l2_info', 'chef', 'matin', 'TD'),
    (4, 'ALGO1', 'l1_mip', 'mbemba', 'aprem', 'TD'),
]
SEMAINE_EN_COURS = date(2026, 11, 23)

PDF_MINIMAL = (b'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n'
               b'2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n'
               b'3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\n'
               b'trailer<</Root 1 0 R>>\n%%EOF\n')

COMPTES_SUPPLEMENTAIRES = [
    ('scolarite_faculte_fse', 'Scolarité — faculté FSE (notes et délibérations de la FSE)'),
    ('enseignant_fse', 'enseignant de la FSE, référent de la L1 ECO : Mon espace'),
    ('multi_modules', 'cumul : RH lecture + Finance caisse + Logistique lecture'),
    ('etudiant_suspendu', 'étudiant suspendu : connexion refusée avec le motif'),
    ('ancien_agent', 'compte désactivé : connexion refusée'),
]


class Command(BaseCommand):
    help = "Crée le jeu de démonstration complet de l'ERP (seed_demo + tous les cas d'écran)."

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Vide d’abord toutes les données (DEBUG seulement).')

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('seed_complet est refusé quand DEBUG=False (comptes de démonstration).')
        call_command('seed_demo', reset=options['reset'], verbosity=0, stdout=io.StringIO())
        self.hasard = random.Random(2027)
        with transaction.atomic():
            self.annee = AnneeAcademique.objects.get(libelle=ANNEE)
            self.u = {u.username: u for u in User.objects.all()}
            self._referentiel()
            self._personnel()
            self._comptes()
            self._historique()
            self._etudiants()
            self._synchroniser_notes()
            self._edt()
            self._rh()
            self._scolarite()
            self._finance()
            self._logistique()
            self._audit()
        self._resume()

    # ── Outils ───────────────────────────────────────────────────
    def _user(self, username, groupes=(), personne=None, actif=True):
        user = User.objects.filter(username=username).first()
        if user is None:
            user = User.objects.create_user(username, password=MOT_DE_PASSE_DEMO, is_active=actif)
            definir_droits(user, list(groupes))
        if personne is not None and personne.user_id != user.pk:
            personne.user = user
            personne.save()
        self.u[username] = user
        return user

    def _classe(self, code_parcours, code, annee=None):
        type_parcours = 'Licence' if code_parcours[0] == 'L' else 'Master'
        qs = Classe.objects.filter(annee=annee or self.annee, parcours__type_parcours=type_parcours,
                                   parcours__niveau=int(code_parcours[1]))
        return qs.get(portail__code=code) if code_parcours == 'L1' else qs.get(filiere__code=code)

    def _classe_creee(self, code_parcours, code, annee):
        type_parcours = 'Licence' if code_parcours[0] == 'L' else 'Master'
        parcours = Parcours.objects.get(type_parcours=type_parcours, niveau=int(code_parcours[1]))
        lien = {'portail': Portail.objects.get(code=code)} if code_parcours == 'L1' else {
            'filiere': Filiere.objects.get(code=code)}
        return Classe.objects.get_or_create(annee=annee, parcours=parcours, **lien)[0]

    def _annee(self, libelle, statut='archivee'):
        debut = int(libelle[:4])
        return AnneeAcademique.objects.get_or_create(libelle=libelle, defaults={
            'date_debut': date(debut, 10, 1), 'date_fin': date(debut + 1, 7, 31), 'statut': statut})[0]

    def _enseignant(self, nom, prenom, genre, departement, grade):
        personne, _ = Personne.objects.get_or_create(nom=nom, prenom=prenom, defaults={'genre': genre})
        return Enseignant.objects.get_or_create(personne=personne, defaults={
            'departement': Departement.objects.get(libelle=departement), 'grade': grade})[0]

    def _employe(self, nom, prenom, genre, fonction, autre=''):
        personne, _ = Personne.objects.get_or_create(nom=nom, prenom=prenom, defaults={
            'genre': genre, 'telephone': '+242 06 600 00 00', 'adresse': 'Pointe-Noire'})
        Employe.objects.get_or_create(personne=personne, defaults={
            'fonction': fonction, 'fonction_autre': autre, 'lieu_travail': 'Campus de Liambou'})
        return personne

    @staticmethod
    def _contrat(personne, type, debut, fin=None, montant='0', **kw):
        if personne.contrats.exists():
            return personne.contrats.order_by('-date_debut').first()
        champ = 'taux_horaire' if type == 'vacataire' else 'salaire_mensuel'
        return Contrat.objects.create(personne=personne, type=type, date_debut=debut, date_fin=fin,
                                      **{champ: Decimal(montant)}, **kw)

    @staticmethod
    def _ascii(texte):
        return unicodedata.normalize('NFKD', texte).encode('ascii', 'ignore').decode().lower()

    def _etudiant(self, rang, annee_entree, prefixe='etu'):
        nom = NOMS[rang % len(NOMS)]
        prenom, genre = PRENOMS[(rang * 4) % len(PRENOMS)]
        email = f'{self._ascii(prenom)}.{self._ascii(nom)}.{prefixe}{rang + 1}@etu.uccb.cg'
        personne, _ = Personne.objects.get_or_create(email=email, defaults={
            'nom': nom, 'prenom': prenom, 'genre': genre, 'lieu_naissance': 'Pointe-Noire',
            'date_naissance': date(2002 + rang % 5, 1 + rang % 12, 1 + rang % 27),
            'telephone': f'+242 06 {500 + rang:03d} {10 + rang:02d} {20 + rang:02d}', 'adresse': 'Pointe-Noire'})
        return Etudiant.objects.filter(pk=personne.pk).first() or Etudiant.objects.create(
            personne=personne, annee_entree=annee_entree)

    def _inscription(self, etudiant, classe, type, jour):
        return (etudiant.inscriptions.filter(annee=classe.annee).first()
                or inscrire(etudiant, classe, type=type, date=jour))

    def _noter(self, inscription, semestre, *, sauf=(), niveau=None):
        """Notes devoir + session des EC du semestre (sauf les codes donnés, laissés vides)."""
        niveau = niveau if niveau is not None else self.hasard.uniform(7, 16)
        for note in inscription.notes.filter(ec__ue__semestre=semestre).select_related('ec'):
            if note.ec.code in sauf or note.moyenne is not None:
                continue
            note.note_devoir, note.note_session = (
                Decimal(str(round(min(20, max(0, self.hasard.gauss(niveau, 2.5))), 1))) for _ in range(2))
            note.save()

    # ── Référentiel ──────────────────────────────────────────────
    def _referentiel(self):
        for code, libelle, semestre, portail, filiere, ecs in PROGRAMME:
            lien = ({'portail': Portail.objects.get(code=portail)} if portail else
                    {'filiere': Filiere.objects.get(code=filiere)})
            ue, _ = UniteEnseignement.objects.get_or_create(code=code, defaults={
                'libelle': libelle, 'semestre': semestre, **lien})
            for code_ec, lib, credits, dep in ecs:
                ElementConstitutif.objects.get_or_create(code=code_ec, defaults={
                    'ue': ue, 'libelle': lib, 'credits': credits, 'departement': Departement.objects.get(libelle=dep),
                    'heures_cm': credits * 6, 'heures_td': credits * 4, 'heures_tp': credits * 2,
                    'description': f'{lib} — programme de démonstration.'})
        self.ondongo = self._enseignant('Ondongo', 'Fabrice', 'M', 'Économie', 'Professeur')
        self.tsiba = self._enseignant('Tsiba', 'Laure', 'F', 'Informatique', 'Ingénieur')
        chefs = {'Biologie': 'Okemba', 'Économie': 'Ondongo', 'Gestion': 'Loemba'}
        for dep in Departement.objects.filter(chef__isnull=True, libelle__in=chefs):
            dep.chef = Enseignant.objects.get(personne__nom=chefs[dep.libelle])
            dep.save()
        responsables = {'INFO': 'Mbemba', 'BIO': 'Okemba', 'ECO': 'Ondongo', 'GEST': 'Loemba'}
        for fil in Filiere.objects.filter(responsable__isnull=True, code__in=responsables):
            fil.responsable = Enseignant.objects.get(personne__nom=responsables[fil.code])
            fil.save()
        for code, nom, genre in (('FST', 'Hortense Mabika', 'F'), ('FSE', 'Gilbert Ngouala', 'M')):
            fac = Faculte.objects.filter(code=code, nom_vice_doyen='').first()
            if fac:
                fac.nom_vice_doyen, fac.genre_vice_doyen = nom, genre
                fac.save()

    def _personnel(self):
        self._contrat(self.ondongo.personne, 'permanent', date(2019, 9, 1), None, '700000', diplome='Doctorat d’État',
                      rib='CG39 3001 0000 9001 0001', numero_secu='CNSS-1987-0042')
        self._contrat(self.tsiba.personne, 'vacataire', date(2027, 1, 4), date(2027, 7, 31), '5500',   # à venir
                      diplome='Diplôme d’ingénieur')
        self._contrat(self._employe('Mpassi', 'Aline', 'F', 'menage'), 'permanent', date(2027, 1, 4), None,
                      '110000')                                                                       # à venir
        self._employe('Nkodia', 'Firmin', 'M', 'technicien')                                          # sans contrat
        self.mpassi = self._employe('Mpassi', 'Hervé', 'M', 'chauffeur')
        self._contrat(self.mpassi, 'permanent', date(2026, 9, 1), None, '180000')
        self.milongo = self._employe('Milongo', 'Rodrigue', 'M', 'chauffeur')
        self._contrat(self.milongo, 'permanent', date(2026, 9, 1), None, '180000')
        ancien = self._employe('Moukoko', 'Alain', 'M', 'autre', 'Agent administratif')
        self._contrat(ancien, 'permanent', date(2021, 1, 4), date(2026, 3, 31), '160000')
        self.ancien_agent = ancien

    def _comptes(self):
        self._user('scolarite_faculte_fse', ['scolarite_faculte'])
        RattachementFaculte.objects.get_or_create(user=self.u['scolarite_faculte_fse'],
                                                  defaults={'faculte': Faculte.objects.get(code='FSE')})
        self._user('enseignant_fse', personne=self.ondongo.personne)
        self._user('multi_modules', ['rh_utilisateur', 'finance_utilisateur', 'logistique_utilisateur'])
        self._user('ancien_agent', ['rh_utilisateur'], personne=self.ancien_agent, actif=False)

    # ── Année 2025-2026 archivée ─────────────────────────────────
    def _historique(self):
        precedente = self._annee(ANNEE_PRECEDENTE)
        l1_mip = self._classe_creee('L1', 'MIP', precedente)
        l3_info = self._classe_creee('L3', 'INFO', precedente)
        if l1_mip.inscriptions.exists():
            return
        precedente.statut = 'active'   # le temps d'inscrire, de noter et de délibérer
        precedente.save()
        for niveau in (1, 2, 3):
            Tarif.objects.get_or_create(annee=precedente, parcours=Parcours.objects.get(type_parcours='Licence',
                                                                                         niveau=niveau),
                                        defaults={'montant': Decimal('1200000'), 'nombre_mensualites': 10})
        # Les L2 INFO de cette année ont fait leur L1 MIP l'an dernier.
        anciens = [i.etudiant for i in self._classe('L2', 'INFO').inscriptions.order_by('pk')]
        inscriptions = [self._inscription(e, l1_mip, 'premiere', date(2025, 10, 1)) for e in anciens]
        # Un diplômé : L3 INFO 2025-2026, entré en 2023.
        diplome = self._etudiant(99, self._annee('2023-2024'), prefixe='alumni')
        inscriptions.append(self._inscription(diplome, l3_info, 'reinscription', date(2025, 10, 1)))
        par = self.u.get('scolarite_faculte')
        for inscription in inscriptions:
            for semestre in inscription.classe.semestres:
                self._noter(inscription, semestre, niveau=15 if inscription.etudiant == diplome else None)
        for classe in (l1_mip, l3_info):
            for semestre in classe.semestres:
                deliberation(classe, semestre, enregistrer=True, par=par)
        for n, inscription in enumerate(inscriptions):
            dossier = FraisScolarite.objects.get(inscription=inscription)
            if dossier.reste > 0:
                paiements.encaisser(dossier, dossier.reste, ('virement', 'especes')[n % 2],
                                    date=date(2026, 6, 1 + n % 25), reference=f'SOLDE-25-{n:03d}',
                                    par=self.u.get('finance_utilisateur'), historique=True)
        Inscription.objects.filter(pk__in=[i.pk for i in inscriptions]).update(statut='terminee')
        Etudiant.objects.filter(pk=diplome.pk).update(statut='diplome')
        precedente.statut = 'archivee'
        precedente.save()

    # ── Étudiants de l'année ─────────────────────────────────────
    def _etudiants(self):
        precedente = self._annee(ANNEE_PRECEDENTE)
        avant = self._annee('2024-2025')
        effectifs = [('L1', 'ECO', 15, self.annee, 'premiere'), ('L2', 'ECO', 8, precedente, 'reinscription'),
                     ('L3', 'INFO', 6, avant, 'reinscription'), ('M1', 'INFO', 3, self.annee, 'premiere')]
        rang = 0
        for niveau, code, effectif, entree, type in effectifs:
            classe = self._classe(niveau, code)
            for _ in range(effectif):
                self._inscription(self._etudiant(rang, entree), classe, type, date(2026, 10, 2))
                rang += 1
        # Un étudiant suspendu (compte rattaché) et un abandon.
        mip = list(self._classe('L1', 'MIP').inscriptions.order_by('pk'))
        suspendu = mip[2].etudiant.personne
        if suspendu.statut != 'suspendu':
            suspendu.statut, suspendu.motif_suspension = 'suspendu', 'Dossier administratif incomplet (baccalauréat).'
            suspendu.save()
        self._user('etudiant_suspendu', personne=suspendu)
        abandon = self._classe('L1', 'BCG').inscriptions.order_by('-pk').first()
        if abandon.statut != 'abandonnee':
            abandon.statut = 'abandonnee'
            abandon.save()
            Etudiant.objects.filter(pk=abandon.etudiant_id).update(statut='abandonne')

    def _synchroniser_notes(self):
        """Les EC ajoutés au programme reçoivent leurs lignes de notes vides."""
        for inscription in Inscription.objects.filter(annee=self.annee).exclude(statut='abandonnee').select_related(
                'classe__parcours'):
            presents = set(inscription.notes.values_list('ec_id', flat=True))
            Note.objects.bulk_create([Note(inscription=inscription, ec=ec) for ec in
                                      inscription.classe.ecs_au_programme() if ec.pk not in presents])

    # ── Emploi du temps ──────────────────────────────────────────
    def _edt(self):
        edt = SeedEdt()
        edt._programme()
        edt._enseignants()
        self.edt = edt
        l1_eco, l3_info = self._classe('L1', 'ECO'), self._classe('L3', 'INFO')
        chef = edt.chef
        loemba = Enseignant.objects.get(personne__nom='Loemba')
        for code in ('MICRO1', 'MATHECO', 'COMPTA1', 'GL', 'IA'):
            edt.ec[code] = ElementConstitutif.objects.get(code=code)
        for code, classe, ens, heures, hors in (
            ('MICRO1', l1_eco, self.ondongo, 30, False), ('COMPTA1', l1_eco, loemba, 24, False),
            ('MATHECO', l1_eco, chef, 24, True),   # intervention inter-départements
            ('GL', l3_info, edt.nkounkou, 24, False), ('IA', l3_info, chef, 24, False),
        ):
            if not AffectationEC.objects.filter(ec=edt.ec[code], classe=classe, enseignant=ens).exists():
                AffectationEC.objects.create(ec=edt.ec[code], classe=classe, enseignant=ens, type_seance=None,
                                             heures_prevues=heures, hors_departement=hors)
        ref, _ = ReferentClasse.objects.get_or_create(enseignant=self.ondongo)
        ref.classes.add(l1_eco)

        semaine = SEMAINE_TYPE + [
            (0, 'MICRO1', l1_eco, self.ondongo, 'matin', 'CM'), (1, 'COMPTA1', l1_eco, loemba, 'matin', 'TD'),
            (2, 'MATHECO', l1_eco, chef, 'matin', 'CM'), (3, 'GL', l3_info, edt.nkounkou, 'midi', 'CM'),
            (4, 'IA', l3_info, chef, 'midi', 'CM'),
        ]
        for decalage, statut in ((0, 'Confirmée'), (1, 'brouillon')):
            lundi = SEMAINE_EN_COURS + timedelta(weeks=decalage)
            for jour, ec, classe, ens, creneau, type_seance in semaine:
                classe = getattr(edt, classe) if isinstance(classe, str) else classe
                ens = getattr(edt, ens) if isinstance(ens, str) else ens
                s = edt._seance(ec, classe, ens, lundi + timedelta(days=jour), creneau, statut, type_seance)
                if jour == 0 and ec == 'ALGO1':
                    edt._seance('INFOBCG', edt.l1_bcg, ens, lundi, creneau, statut, type_seance, liee=s)

        # Semaine du 16 novembre : un cours annulé, un cours reporté au samedi.
        self._seance_speciale('ALGO1', edt.l1_mip, edt.mbemba, date(2026, 11, 16), 'Annulée',
                              libelle='Annulé : enseignante en mission')
        self._seance_speciale('BDD', edt.l2_info, edt.mbemba, date(2026, 11, 17), 'Reportée',
                              libelle='Reporté : salle indisponible', report=date(2026, 11, 21))
        self._documents()

    def _seance_speciale(self, ec, classe, ens, jour, statut, libelle, report=None):
        ec = self.edt.ec[ec]
        if Seance.objects.filter(ec=ec, classe=classe, date_seance=jour).exists():
            return
        extra = {'date_report': report, 'heure_debut_report': time(9, 0), 'heure_fin_report': time(11, 0)} \
            if report else {}
        Seance(ec=ec, classe=classe, enseignant=ens, date_seance=jour, heure_debut=time(9, 0), heure_fin=time(11, 0),
               type_seance='CM', statut=statut, libelle=libelle, **extra).save()

    def _documents(self):
        edt = self.edt
        for titre, nom, contenu, type_doc, ec, classe, ens in (
            ('Algorithmique 1 — chapitre 1', 'algo1-chapitre1.pdf', PDF_MINIMAL, 'cours', 'ALGO1', edt.l1_mip,
             edt.mbemba),
            ('Programmation 1 — TD 1', 'prog1-td1.txt',
             'TD 1 : variables, conditions et boucles.\nExercice 1 : afficher les nombres de 1 à 10.\n'.encode(),
             'td', 'PROG1', edt.l1_mip, edt.nkounkou),
            ('Bases de données — TP SQL', 'bdd-tp-sql.pdf', PDF_MINIMAL, 'tp', 'BDD', edt.l2_info, edt.mbemba),
            ('Réseaux — planning des exposés', 'res-exposes.txt', 'Exposés : semaine du 30 novembre.\n'.encode(),
             'autre', 'RES', edt.l2_info, edt.chef),
        ):
            if not DocumentPedagogique.objects.filter(titre=titre).exists():
                doc = DocumentPedagogique(titre=titre, type_doc=type_doc, ec=edt.ec[ec], classe=classe, enseignant=ens)
                doc.fichier.save(nom, ContentFile(contenu, name=nom), save=False)
                doc.save()

    # ── RH ───────────────────────────────────────────────────────
    def _rh(self):
        rh = SeedRh()
        par = self.u.get('scolarite_faculte')
        # Vacation confirmée avec une heure retirée (motif obligatoire).
        a = rh._affectation_terminee('CRYPTO', 'Cryptographie', 'Nkounkou', date(2026, 11, 7))
        if not HistoriqueVacation.objects.filter(affectation=a).exists():
            vacations.confirmer(a, heures_retenues='3', motif='Une heure non effectuée (retard de l’enseignant).',
                                par=par)
        # Vacation confirmée puis retirée : de nouveau à confirmer, avec son historique.
        a = rh._affectation_terminee('ALGO2', 'Algorithmique avancée', 'Mbemba', date(2026, 11, 14))
        if not HistoriqueVacation.objects.filter(affectation=a).exists():
            v = vacations.confirmer(a, par=par)
            vacations.retirer(v, motif='Heures saisies sur la mauvaise classe.', par=par)
        # Contrat terminé par anticipation : le chauffeur Mpassi part le 20 novembre (alerte en Logistique).
        self._affectation_transport('05', self.mpassi, 'Navette de midi', date(2026, 10, 15))
        contrat = self.mpassi.contrats.order_by('-date_debut').first()
        if contrat.date_fin is None:
            rh_contrats.terminer(contrat, date(2026, 11, 20))

    # ── Scolarité ────────────────────────────────────────────────
    def _scolarite(self):
        par_fst, par_fse = self.u.get('scolarite_faculte'), self.u.get('scolarite_faculte_fse')
        l1_mip, l1_bcg, l1_eco = self._classe('L1', 'MIP'), self._classe('L1', 'BCG'), self._classe('L1', 'ECO')
        l2_info, l2_eco, l3_info = self._classe('L2', 'INFO'), self._classe('L2', 'ECO'), self._classe('L3', 'INFO')
        m1_info = self._classe('M1', 'INFO')
        actives = lambda c: c.inscriptions.exclude(statut='abandonnee').order_by('pk')   # noqa: E731
        # S2 de la L1 MIP en cours de saisie : PHYS2 et PROBA1 pas encore notés.
        for i in actives(l1_mip):
            self._noter(i, 'S2', sauf=('PHYS2', 'PROBA1'))
        # L1 BCG : rattrapage (SR) des EC sous la moyenne, puis délibération du S1.
        if not l1_bcg.inscriptions.filter(resultats__semestre='S1').exists():
            for note in Note.objects.filter(inscription__classe=l1_bcg, ec__ue__semestre='S1', est_absent=False,
                                            moyenne__lt=10, note_sr__isnull=True):
                note.note_sr = min(Decimal('20'), note.moyenne + Decimal('4'))
                note.save()
            deliberation(l1_bcg, 'S1', enregistrer=True, par=par_fst)
        if not l2_info.inscriptions.filter(resultats__semestre='S3').exists():
            for i in actives(l2_info):
                self._noter(i, 'S3')
            deliberation(l2_info, 'S3', enregistrer=True, par=par_fst)
        # L1 ECO : S1 noté et délibéré par la faculté FSE ; L2 ECO noté, à délibérer.
        if not l1_eco.inscriptions.filter(resultats__semestre='S1').exists():
            for n, i in enumerate(actives(l1_eco)):
                self._noter(i, 'S1')
                if n == 4:   # absence à un examen
                    Note.objects.filter(inscription=i, ec__code='COMPTA1').update(
                        note_devoir=None, note_session=None, est_absent=True, moyenne=Decimal('0'))
            deliberation(l1_eco, 'S1', enregistrer=True, par=par_fse)
        for i in actives(l2_eco):
            self._noter(i, 'S3')
        for n, i in enumerate(actives(l3_info)):
            self._noter(i, 'S5', sauf=('IA',) if n % 2 else ())
        for i in actives(m1_info):
            self._noter(i, 'S7', sauf=('SECU',))
        self._documents_emis(par_fst)

    def _documents_emis(self, par):
        etudiant = Personne.objects.filter(user__username='etudiant').first()
        inscriptions = []
        if etudiant is not None:
            inscriptions.append(etudiant.etudiant.inscriptions.get(annee=self.annee))
        inscriptions += list(self._classe('L2', 'INFO').inscriptions.order_by('pk')[:2])
        for inscription in inscriptions:
            if inscription.documents.exists():
                continue
            DocumentEmis.objects.create(type='attestation', inscription=inscription, emis_par=par)
            resultat = inscription.resultats.order_by('semestre').first()
            if resultat is not None:
                DocumentEmis.objects.create(type='releve', inscription=inscription, semestre=resultat.semestre,
                                            decision=resultat.decision, emis_par=par)
        # Relevé d'une année archivée (relevé historique d'un L2 INFO).
        ancienne = Inscription.objects.filter(annee__libelle=ANNEE_PRECEDENTE, resultats__isnull=False).first()
        if ancienne is not None and not ancienne.documents.exists():
            r = ancienne.resultats.order_by('semestre').last()
            DocumentEmis.objects.create(type='releve', inscription=ancienne, semestre=r.semestre,
                                        decision=r.decision, emis_par=par)

    # ── Finance ──────────────────────────────────────────────────
    def _finance(self):
        caisse, resp = self.u.get('finance_utilisateur'), self.u.get('finance_responsable')
        # Paie d'octobre de seed_finance appliquée aux contrats et vacations ajoutés ici : sans cela, la relance
        # de seed_demo la compléterait (la commande ne serait plus idempotente).
        seed_finance = SeedFinance()
        seed_finance.responsable = resp
        seed_finance._paie()
        suivante = AnneeAcademique.objects.get(libelle='2027-2028')
        for niveau, montant in ((1, '1600000'), (2, '1600000'), (3, '1700000')):
            Tarif.objects.get_or_create(annee=suivante, parcours=Parcours.objects.get(type_parcours='Licence',
                                                                                       niveau=niveau),
                                        defaults={'montant': Decimal(montant), 'nombre_mensualites': 8,
                                                  'jour_echeance': 10})
        frais.creer_dossiers_manquants()
        compte_demo = Personne.objects.filter(user__username='etudiant').values_list('pk', flat=True).first()
        dossiers = (FraisScolarite.objects.filter(inscription__annee=self.annee, montant_du__gt=0)
                    .exclude(inscription__etudiant_id=compte_demo).exclude(inscription__statut='abandonnee')
                    .order_by('pk'))
        # Paiements des nouveaux inscrits (FSE, L3) : profils variés. Chacun reçoit un paiement : sinon seed_finance,
        # relancé par seed_demo, réglerait les dossiers restés vides (il en laisse déjà sans paiement).
        modes = ['especes', 'mobile_money', 'virement', 'cheque']
        nouveaux = dossiers.filter(inscription__classe__in=[self._classe('L1', 'ECO'), self._classe('L2', 'ECO'),
                                                             self._classe('L3', 'INFO')])
        for n, d in enumerate(nouveaux):
            part = [Decimal('1'), Decimal('0.1'), Decimal('0.2'), Decimal('0.3'), Decimal('0.05')][n % 5]
            if part and not d.paiements.exists():
                paiements.encaisser(d, (d.montant_du * part).quantize(Decimal('1')), modes[n % 4],
                                    date=date(2026, 11, 2 + n % 20), reference=f'FSE-{n:03d}', par=caisse,
                                    historique=True)
        # Bourse : montant ajusté à 50 % (L1 BCG, sans paiement).
        if not FraisScolarite.objects.filter(montant_ajuste=True).exists():
            d = dossiers.filter(paiements__isnull=True, inscription__classe=self._classe('L1', 'BCG')).first()
            if d:
                frais.ajuster(d, d.montant_du / 2, par=resp)
        # Échéancier adapté en trois versements.
        if not FraisScolarite.objects.filter(echeancier_adapte=True).exists():
            d = dossiers.filter(paiements__isnull=True, montant_ajuste=False,
                                inscription__classe=self._classe('L2', 'INFO')).first()
            if d:
                tiers = (d.montant_du / 3).quantize(Decimal('1'))
                frais.adapter_echeancier(d, [('2026-10', date(2026, 11, 5), tiers),
                                             ('2027-01', date(2027, 2, 5), tiers),
                                             ('2027-04', date(2027, 5, 5), d.montant_du - 2 * tiers)], par=resp)
        # Chèque rejeté : paiement annulé puis réglé en espèces.
        if not PaiementEtudiant.objects.filter(annule=True).exists():
            p = PaiementEtudiant.objects.filter(mode='cheque', dossier__in=dossiers).order_by('pk').first()
            if p:
                paiements.annuler_paiement(p, 'Chèque rejeté par la banque (sans provision).', par=resp)
                paiements.encaisser(p.dossier, p.montant, 'especes', date=timezone.localdate(),
                                    reference=f'{p.reference}-ESP', par=caisse)
        # Paie de novembre : une ligne ajustée, une payée en partie, la moitié réglée.
        if not Paie.objects.filter(mois='2026-11').exists():
            paie.generer_salaires('2026-11', par=resp)
            lignes = list(Paie.objects.filter(mois='2026-11').order_by('pk'))
            paie.ajuster(lignes[0], lignes[0].montant_du - Decimal('20000'), par=resp)
            for n, ligne in enumerate(lignes):
                ligne.refresh_from_db()
                if n == 1:
                    paie.payer(ligne, ligne.montant_du / 2, 'virement', date=date(2026, 11, 25), par=resp,
                               historique=True)
                elif n % 2 == 0:
                    paie.payer(ligne, ligne.montant_du, 'virement', date=date(2026, 11, 25), par=resp,
                               historique=True)
        # Virement de salaire d'octobre parti sur un mauvais RIB : annulé.
        if not PaiementPaie.objects.filter(annule=True).exists():
            p = PaiementPaie.objects.filter(paie__mois='2026-10').order_by('pk').first()
            if p:
                paie.annuler_paiement_paie(p, 'Virement rejeté : RIB erroné.', par=resp)
        for libelle, montant, jour in (('Subvention du diocèse', '500000', date(2026, 11, 12)),
                                       ('Facture d’électricité — novembre', '-145000', date(2026, 11, 20)),
                                       ('Achat de fournitures (doublon)', '-85000', date(2026, 11, 3))):
            if not Operation.objects.filter(libelle=libelle).exists():
                op = paiements.operation_manuelle(libelle, montant, jour, par=resp, historique=True)
                if 'doublon' in libelle:
                    paiements.annuler_operation(op, 'Saisie en double de l’achat du 3 novembre.', par=resp)

    # ── Logistique ───────────────────────────────────────────────
    def _bus(self, numero, plaque, capacite, statut='actif'):
        return Bus.objects.get_or_create(numero=numero, defaults={'plaque': plaque, 'capacite': capacite,
                                                                   'statut': statut})[0]

    def _trajet(self, nom):
        trajets = {'Navette de midi': ('Campus de Liambou', 'Pointe-Noire centre', time(12, 0), time(12, 45)),
                   'Ligne C — Ngoyo': ('Ngoyo', 'Campus de Liambou', time(6, 15), time(7, 20))}
        if nom not in trajets:
            return Trajet.objects.get(nom=nom)
        d, a, hd, ha = trajets[nom]
        return Trajet.objects.get_or_create(nom=nom, defaults={'depart': d, 'destination': a, 'heure_depart': hd,
                                                               'heure_arrivee': ha})[0]

    def _affectation_transport(self, numero, personne, trajet, debut, fin=None):
        bus = self._bus(numero, f'CG-{int(numero):03d}-AA', 30) if numero in ('05', '06') else Bus.objects.get(
            numero=numero)
        chauffeur = personne.employe
        if not AffectationTransport.objects.filter(bus=bus, chauffeur=chauffeur, date_debut=debut).exists():
            AffectationTransport.objects.create(bus=bus, chauffeur=chauffeur, trajet=self._trajet(trajet),
                                                date_debut=debut, date_fin=fin)
        return bus

    def _logistique(self):
        resp = self.u.get('finance_responsable')
        self._bus('04', 'CG-004-AA', 25, 'hors_service')
        bus05 = self._bus('05', 'CG-005-AA', 30)
        # Affectation passée : Nzaba conduisait le bus 01 en septembre.
        nzaba = Personne.objects.get(nom='Nzaba', prenom='Didier')
        self._affectation_transport('01', nzaba, 'Ligne A — Centre-ville', date(2026, 9, 1), date(2026, 9, 30))
        # Affectation à venir : Milongo prend la ligne C le 7 décembre.
        self._affectation_transport('06', self.milongo, 'Ligne C — Ngoyo', date(2026, 12, 7))
        for bus, type_, montant, jour, description, motif in (
            (Bus.objects.get(numero='01'), 'carburant', '90000', date(2026, 11, 20), 'Plein de gazole', None),
            (bus05, 'entretien', '45000', date(2026, 11, 18), 'Pneus avant', None),
            (bus05, 'reparation', '210000', date(2026, 11, 19), 'Alternateur', 'Facture enregistrée deux fois.'),
        ):
            if not DepenseTransport.objects.filter(bus=bus, date=jour, type=type_).exists():
                dep = transports.enregistrer(bus, type_, montant, date=jour, description=description, par=resp,
                                             historique=True)
                if motif:
                    transports.annuler_depense(dep, motif, par=resp)

    # ── Journal d'audit ──────────────────────────────────────────
    def _audit(self):
        traces = [
            (30, 'parametres', 'parametres', 'suspension', 'Compte suspendu — dossier administratif incomplet'),
            (29, 'parametres', 'parametres', 'reactivation', 'Compte réactivé après régularisation'),
            (28, 'parametres', 'parametres', 'mot_de_passe', 'Mot de passe réinitialisé pour enseignant'),
            (27, None, 'core', 'activation_compte', 'Activation du compte étudiant par l’intéressé'),
            (26, None, 'core', 'demande_reinitialisation', 'Demande de réinitialisation du mot de passe'),
            (26, None, 'core', 'reinitialisation_mot_de_passe', 'Mot de passe changé par lien de réinitialisation'),
            (25, 'scolarite_secretariat', 'scolarite', 'creation_etudiant', 'Création de la fiche Bakala Jonas'),
            (24, 'scolarite_secretariat', 'scolarite', 'statut_etudiant', 'Statut passé à « abandonné » (L1 BCG)'),
            (23, 'scolarite_secretariat', 'scolarite', 'attestation', 'Attestation de fréquentation émise'),
            (22, 'scolarite_faculte', 'scolarite', 'saisie_notes', 'Saisie des notes de ALGO1 — L1 MIP'),
            (21, 'scolarite_faculte', 'scolarite', 'deliberation', 'Délibération du S1 — L1 MIP'),
            (20, 'scolarite_faculte', 'scolarite', 'reouverture_deliberation', 'Réouverture du S1 — L1 MIP'),
            (19, 'scolarite_faculte', 'scolarite', 'releve', 'Relevé de notes S1 émis'),
            (18, 'scolarite_secretariat', 'scolarite', 'promotion', 'Promotion des admis de L1 MIP vers 2027-2028'),
            (18, 'scolarite_secretariat', 'scolarite', 'orientation', 'Orientation en L2 INFO'),
            (17, 'scolarite_faculte', 'rh', 'confirmation_vacation', 'Vacation CRYPTO — 3 h retenues'),
            (16, 'scolarite_faculte', 'rh', 'retrait_vacation', 'Vacation ALGO2 retirée — mauvaise classe'),
            (15, 'rh_responsable', 'rh', 'fin_contrat', 'Fin de contrat de Mpassi Hervé au 20/11/2026'),
            (14, 'finance_utilisateur', 'finance', 'paiement_frais', 'Encaissement de 150 000 FCFA (espèces)'),
            (13, 'finance_responsable', 'finance', 'annulation_paiement', 'Chèque rejeté par la banque'),
            (12, 'finance_responsable', 'finance', 'ajustement_frais', 'Bourse : montant ramené à 50 %'),
            (11, 'finance_responsable', 'finance', 'echeancier_adapte', 'Échéancier en trois versements'),
            (10, 'finance_responsable', 'finance', 'generation_paie', 'Génération des salaires de 2026-11'),
            (9, 'finance_responsable', 'finance', 'ajustement_paie', 'Salaire réduit de 20 000 FCFA (absence)'),
            (8, 'finance_responsable', 'finance', 'paiement_paie', 'Paiement des salaires de 2026-11'),
            (7, 'finance_responsable', 'finance', 'annulation_paiement_paie', 'Virement rejeté : RIB erroné'),
            (6, 'finance_responsable', 'finance', 'operation_manuelle', 'Subvention du diocèse : 500 000 FCFA'),
            (5, 'finance_responsable', 'finance', 'annulation_operation', 'Achat de fournitures saisi en double'),
            (4, 'finance_responsable', 'finance', 'depense_transport', 'Bus 05 : alternateur 210 000 FCFA'),
            (4, 'finance_responsable', 'finance', 'annulation_depense_transport', 'Facture enregistrée deux fois'),
            (3, 'logistique_responsable', 'logistique', 'statut_bus', 'Bus 04 passé hors service'),
            (2, 'logistique_responsable', 'logistique', 'fin_affectation', 'Fin de l’affectation du bus 01'),
            (1, 'logistique_responsable', 'logistique', 'annulation_affectation', 'Affectation du bus 03 annulée'),
        ]
        maintenant = timezone.now()
        for jours, username, module, action, description in traces:
            if JournalAudit.objects.filter(module=module, action=action, description=description).exists():
                continue
            entree = JournalAudit.objects.create(utilisateur=self.u.get(username) if username else None, module=module,
                                                 action=action, description=description,
                                                 adresse_ip=f'192.168.1.{10 + jours}')
            JournalAudit.objects.filter(pk=entree.pk).update(
                date=maintenant - timedelta(days=jours, hours=jours % 7, minutes=jours * 7 % 60))

    # ── Résumé ───────────────────────────────────────────────────
    def _resume(self):
        self.stdout.write(self.style.SUCCESS('ERP de démonstration complet prêt.'))
        self.stdout.write(f'Mot de passe de tous les comptes : {MOT_DE_PASSE_DEMO}')
        for identifiant, role in PROFILS + COMPTES_SUPPLEMENTAIRES:
            if User.objects.filter(username=identifiant).exists():
                self.stdout.write(f'  {identifiant:<24} {role}')
        self.stdout.write(
            f'{Etudiant.objects.count()} étudiants, {Inscription.objects.count()} inscriptions, '
            f'{Seance.objects.count()} séances, {Contrat.objects.count()} contrats, '
            f'{Vacation.objects.count()} vacations, {Operation.objects.count()} opérations, '
            f'{JournalAudit.objects.count()} traces d’audit.')
