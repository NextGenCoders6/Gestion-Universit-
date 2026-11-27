import shutil
import tempfile
from io import StringIO

from django.contrib.auth.models import User
from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings

from core.models import AnneeAcademique, Etudiant, JournalAudit, Personne
from edt.models import DocumentPedagogique, Seance
from finance.models import FraisScolarite, Operation, PaiementEtudiant, Paie
from logistique import affectations
from logistique.models import Bus
from rh.models import Contrat, HistoriqueVacation, Vacation
from scolarite.models import DocumentEmis, Inscription, ResultatSemestre

MEDIA = tempfile.mkdtemp(prefix='seed_complet_')


@override_settings(DEBUG=True, MEDIA_ROOT=MEDIA)
class SeedCompletTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        self.sortie = StringIO()
        call_command('seed_complet', stdout=self.sortie)

    def compter(self):
        return [m.objects.count() for m in (User, Etudiant, Inscription, Seance, Contrat, Vacation, Operation, Paie,
                                            DocumentEmis, DocumentPedagogique, JournalAudit)]

    def test_idempotent(self):
        avant = self.compter()
        call_command('seed_complet', stdout=StringIO())
        self.assertEqual(self.compter(), avant)

    def test_reset(self):
        call_command('seed_complet', reset=True, stdout=StringIO())
        self.assertTrue(Operation.objects.filter(annule__isnull=False).exists())

    def test_tous_les_etats(self):
        statuts = set(Seance.objects.values_list('statut', flat=True))
        self.assertEqual(statuts, {'brouillon', 'Confirmée', 'Annulée', 'Reportée'})
        self.assertEqual(set(Inscription.objects.values_list('statut', flat=True)), {'active', 'terminee', 'abandonnee'})
        self.assertEqual(set(Etudiant.objects.values_list('statut', flat=True)), {'actif', 'diplome', 'abandonne'})
        self.assertTrue(Personne.objects.filter(statut='suspendu').exists())
        self.assertEqual({c.etat() for c in Contrat.objects.all()}, {'en_cours', 'expire', 'a_venir'})
        self.assertEqual(set(HistoriqueVacation.objects.values_list('action', flat=True)), {'confirmation', 'retrait'})
        self.assertEqual({d.statut for d in FraisScolarite.objects.all()}, {'paye', 'partiel', 'non_paye'})
        self.assertTrue(FraisScolarite.objects.filter(montant_ajuste=True).exists())
        self.assertTrue(FraisScolarite.objects.filter(echeancier_adapte=True).exists())
        self.assertTrue(PaiementEtudiant.objects.filter(annule=True).exists())
        self.assertEqual({p.statut for p in Paie.objects.all()}, {'paye', 'partiel', 'en_attente'})
        self.assertEqual(set(Operation.objects.values_list('categorie', flat=True)),
                         {'frais', 'salaire', 'vacation', 'transport', 'manuelle', 'annulation'})
        self.assertEqual(set(Bus.objects.values_list('statut', flat=True)), {'actif', 'maintenance', 'hors_service'})
        self.assertEqual(len(affectations.alertes()), 1)
        self.assertEqual(set(DocumentEmis.objects.values_list('type', flat=True)), {'attestation', 'releve'})
        self.assertEqual(DocumentPedagogique.objects.count(), 4)
        self.assertTrue(AnneeAcademique.objects.filter(statut='archivee', inscriptions__isnull=False).exists())
        self.assertTrue(ResultatSemestre.objects.filter(inscription__classe__portail__code='ECO').exists())
        self.assertEqual(set(JournalAudit.objects.values_list('module', flat=True)),
                         {'core', 'parametres', 'scolarite', 'rh', 'finance', 'logistique'})
        self.assertFalse(User.objects.get(username='ancien_agent').is_active)
        self.assertIn('scolarite_faculte_fse', self.sortie.getvalue())

    @override_settings(DEBUG=False)
    def test_refuse_hors_debug(self):
        with self.assertRaises(CommandError):
            call_command('seed_complet', stdout=StringIO())
