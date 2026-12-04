import re
import tempfile
from datetime import date, datetime
from io import StringIO
from pathlib import Path

from django.conf import settings
from django.core.management import CommandError, call_command
from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from core.models import Etudiant
from core.simulation.horloge import MODULES_DATE, Horloge

APPS = ('core', 'edt', 'scolarite', 'rh', 'finance', 'logistique')


class HorlogeTests(TestCase):
    def test_aucun_date_today_hors_des_modules_patches(self):
        """Un nouvel appel à date.today() échapperait à l'horloge virtuelle : la simulation se tromperait de date."""
        base = Path(settings.BASE_DIR)
        motif = re.compile(r'\b(date|date_type)\.today\(|datetime\.(now|today)\(')
        fautifs = []
        for app in APPS:
            for fichier in (base / app).rglob('*.py'):
                relatif = fichier.relative_to(base)
                if {'tests', 'migrations', 'management', 'simulation'} & set(relatif.parts):
                    continue
                module = '.'.join(relatif.with_suffix('').parts)
                if motif.search(fichier.read_text(encoding='utf-8')) and module not in MODULES_DATE:
                    fautifs.append(module)
        self.assertEqual(fautifs, [])

    def test_horloge_deplace_toutes_les_dates(self):
        import core.validateurs
        import rh.vacations
        horloge = Horloge(date(2027, 3, 15))
        with horloge.active():
            self.assertEqual(timezone.localdate(), date(2027, 3, 15))
            self.assertEqual(core.validateurs.date.today(), date(2027, 3, 15))
            self.assertEqual(rh.vacations.date.today(), date(2027, 3, 15))
            horloge.avancer_a(date(2027, 3, 16))
            self.assertEqual(timezone.localdate(), date(2027, 3, 16))
            from rh.models import HistoriqueVacation
            self.assertEqual(HistoriqueVacation._meta.get_field('le').default().date(), date(2027, 3, 16))
        self.assertNotEqual(timezone.localdate(), date(2027, 3, 16))
        self.assertIsInstance(timezone.now(), datetime)


@override_settings(DEBUG=True)
class GardeFousTests(TestCase):
    @override_settings(DEBUG=False)
    def test_refuse_hors_debug(self):
        with self.assertRaises(CommandError):
            call_command('simuler_annee', stdout=StringIO())

    def test_refuse_sans_reset_sur_base_peuplee(self):
        call_command('seed_demo', stdout=StringIO())
        self.assertTrue(Etudiant.objects.exists())
        with self.assertRaises(CommandError):
            call_command('simuler_annee', stdout=StringIO())


@override_settings(DEBUG=True, MEDIA_ROOT=tempfile.mkdtemp(prefix='simulation_'))
class SimulationCourteTests(TransactionTestCase):
    """Début d'année (préparation + première semaine de rentrée) : chaque requête passe par l'API."""

    def test_rentree(self):
        rapport = Path(tempfile.mkdtemp()) / 'rapport.md'
        call_command('simuler_annee', reset=True, effectif=20, jusqu_au=date(2026, 10, 3), rapport=str(rapport),
                     stdout=StringIO())
        texte = rapport.read_text(encoding='utf-8')
        self.assertIn('# Rapport de simulation', texte)
        self.assertGreater(Etudiant.objects.count(), 0)
        from finance.models import FraisScolarite
        self.assertEqual(FraisScolarite.objects.count(), Etudiant.objects.count())
        from edt.models import Seance
        self.assertTrue(Seance.objects.filter(statut='Confirmée', date_seance__gte=date(2026, 10, 5)).exists())
