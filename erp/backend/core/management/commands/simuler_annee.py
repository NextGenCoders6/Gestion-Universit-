"""Simule l'année universitaire 2026-2027 entière, par l'API, avec le compte de chaque profil.

Repart d'une base vidée (seed_socle --reset), joue chaque jour du 01/09/2026 au 31/07/2027 avec une horloge
virtuelle, puis écrit un rapport des anomalies rencontrées (erreurs serveur, refus injustifiés, refus manquants,
incohérences de données, lenteurs). DEBUG seulement.
"""
import io
import time
from datetime import date
from pathlib import Path
from unittest import mock

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connection

from core.models import Etudiant
from core.simulation.calendrier import DEBUT, FIN, Simulation


class Command(BaseCommand):
    help = "Simule l'année 2026-2027 entière par l'API et écrit le rapport des anomalies (DEBUG seulement)."

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Vide la base avant (obligatoire si elle est peuplée).')
        parser.add_argument('--effectif', type=int, default=1500, help="Nombre d'étudiants visé (défaut 1500).")
        parser.add_argument('--graine', type=int, default=2026, help='Graine du hasard (même graine, même année).')
        parser.add_argument('--jusqu-au', dest='jusqu_au', type=date.fromisoformat, default=FIN,
                            help=f'Dernier jour simulé (défaut {FIN}).')
        parser.add_argument('--rapport', help='Chemin du rapport Markdown (défaut rapports/simulation-<graine>.md).')

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('simuler_annee est refusé quand DEBUG=False (elle vide la base).')
        if not options['reset'] and Etudiant.objects.exists():
            raise CommandError('La base contient déjà des étudiants : relancez avec --reset (elle sera vidée).')
        if not DEBUT <= options['jusqu_au'] <= FIN:
            raise CommandError(f'--jusqu-au doit être entre {DEBUT} et {FIN}.')
        if connection.vendor == 'sqlite':
            # Chaque requête de la simulation valide sa transaction : avec la synchronisation disque par défaut,
            # SQLite met plus d'une seconde par commit sur certains postes. Base jetable : on s'en passe.
            with connection.cursor() as curseur:
                curseur.execute('PRAGMA journal_mode=WAL')
                curseur.execute('PRAGMA synchronous=OFF')
        self.stdout.write('Base vidée, socle et comptes de démonstration…')
        call_command('seed_socle', reset=True, stdout=io.StringIO())

        simulation = Simulation(effectif=options['effectif'], graine=options['graine'], jusqu_au=options['jusqu_au'],
                                journal=self.stdout.write)
        debut = time.perf_counter()
        # Les requêtes viennent du client de test (hôte « testserver ») ; la limitation de débit, réglée pour
        # des humains (1000 requêtes/min), bloquerait une simulation qui en fait bien plus.
        with mock.patch.object(settings, 'ALLOWED_HOSTS', [*settings.ALLOWED_HOSTS, 'testserver']), \
                mock.patch('rest_framework.views.APIView.get_throttles', lambda self: []):
            rapport = simulation.jouer()
        duree = time.perf_counter() - debut

        chemin = Path(options['rapport'] or Path(settings.BASE_DIR) / 'rapports' / f"simulation-{options['graine']}.md")
        chemin.parent.mkdir(parents=True, exist_ok=True)
        contexte = {'annee': Simulation.LIBELLE, 'graine': options['graine'], 'effectif': options['effectif'],
                    'debut': DEBUT, 'fin': options['jusqu_au'], 'duree': f'{duree / 60:.1f} min'}
        chemin.write_text(rapport.markdown(contexte), encoding='utf-8')

        groupes = rapport.par_gravite()
        self.stdout.write(self.style.SUCCESS(
            f"Année simulée en {duree / 60:.1f} min : {rapport.compteurs['requetes']} requêtes, "
            f"{len(groupes['bloquant'])} bloquants, {len(groupes['majeur'])} majeurs, {len(groupes['mineur'])} mineurs."))
        self.stdout.write(f'Rapport : {chemin}')
