"""Horloge virtuelle : déplace « maintenant » pour toute l'application pendant la simulation.

Trois façons de lire la date coexistent dans le code :
- `django.utils.timezone.now()` / `localdate()` (et `auto_now_add`, qui appelle `timezone.now()`) ;
- `date.today()` dans quelques modules (MODULES_DATE ci-dessous) ;
- `default=timezone.now` sur des champs : la fonction est capturée à l'import, on remplace le défaut du champ.

Les patchs sont posés une fois (`with horloge.active():`) et lisent l'état de l'horloge : avancer le jour
ne coûte rien. Un test (core/tests/test_simulation.py) vérifie qu'aucun autre module n'appelle
`date.today()` : sinon la simulation se tromperait de date sans bruit.
"""
import contextlib
import datetime as dt
import importlib
from unittest import mock

from django.apps import apps
from django.utils import timezone

# Module → nom sous lequel il importe `datetime.date`.
MODULES_DATE = {
    'core.validateurs': 'date',
    'edt.quotas': 'date',
    'edt.models': 'date_type',
    'edt.validation': 'date_type',
    'rh.vacations': 'date',
}

DEBUT_JOURNEE = 8 * 60
FIN_JOURNEE = 17 * 60


class Horloge:
    """Le jour simulé et une heure qui avance d'une minute par lecture, de 8 h à 17 h."""

    def __init__(self, jour):
        self.jour = jour
        self.minutes = DEBUT_JOURNEE

    def avancer_a(self, jour):
        self.jour = jour
        self.minutes = DEBUT_JOURNEE

    def instant(self):
        self.minutes = min(self.minutes + 1, FIN_JOURNEE)
        naif = dt.datetime.combine(self.jour, dt.time(self.minutes // 60, self.minutes % 60))
        return timezone.make_aware(naif)

    @contextlib.contextmanager
    def active(self):
        horloge = self
        maintenant = self.instant
        reel = timezone.now

        class DateSimulee(dt.date):
            @classmethod
            def today(cls):
                return horloge.jour

        champs = [f for m in apps.get_models() for f in m._meta.concrete_fields if f.default is reel]
        with contextlib.ExitStack() as pile:
            pile.enter_context(mock.patch('django.utils.timezone.now', maintenant))
            for module, nom in MODULES_DATE.items():
                pile.enter_context(mock.patch.object(importlib.import_module(module), nom, DateSimulee))
            for champ in champs:
                pile.enter_context(mock.patch.object(champ, 'default', maintenant))
            yield self
