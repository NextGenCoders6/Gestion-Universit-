"""Les acteurs de la simulation : un compte par profil, des requêtes HTTP réelles (APIClient, dans le processus).

Chaque appel est chronométré et jugé :
- 5xx → anomalie « serveur » (bloquant) ;
- geste valide (attendu='ok') refusé en 4xx → anomalie « refus » (majeur) ;
- sonde négative (attendu='refus') acceptée en 2xx → anomalie « manquant » (majeur).
"""
import time
import traceback

from django.contrib.auth.models import User
from django.core.signals import got_request_exception
from rest_framework.test import APIClient

from core.management.commands.seed_socle import MOT_DE_PASSE_DEMO

SEUIL_LENTEUR = 2.0


class ReponseVide:
    status_code = 0
    data = None

    def json(self):
        return None


class Acteur:
    def __init__(self, simulation, username):
        self.sim = simulation
        self.username = username
        self.client = APIClient(raise_request_exception=False)
        self.user = None

    def connecter(self):
        """Vraie connexion (POST /api/core/token/) puis force_authenticate pour la suite."""
        rep = self.client.post('/api/core/token/', {'username': self.username, 'password': MOT_DE_PASSE_DEMO},
                               format='json')
        if rep.status_code != 200:
            self.sim.rapport.signaler('refus', 'bloquant', 'core', f'Connexion impossible pour {self.username}',
                                      jour=self.sim.horloge.jour, profil=self.username, methode='POST',
                                      url='/api/core/token/', statut=rep.status_code, reponse=_donnees(rep))
        self.user = User.objects.get(username=self.username)
        self.client.force_authenticate(self.user)
        return rep

    # ── requêtes ──────────────────────────────────────────────────────────
    def appel(self, methode, url, corps=None, *, geste='', module='', attendu='ok', gravite=None, fmt='json'):
        erreurs = []

        def capter(sender, request=None, **kwargs):
            erreurs.append(traceback.format_exc())

        got_request_exception.connect(capter, weak=False)
        debut = time.perf_counter()
        try:
            fonction = getattr(self.client, methode.lower())
            if methode.upper() == 'DELETE' and corps:
                # Comme le navigateur : les paramètres d'un DELETE vont dans l'URL, pas dans le corps.
                from urllib.parse import urlencode
                url = f'{url}?{urlencode(corps)}'
                rep = fonction(url)
            elif methode.upper() == 'GET' and corps:
                rep = fonction(url, corps)
            elif corps is None:
                rep = fonction(url)
            else:
                rep = fonction(url, corps, format=fmt)
        except Exception:  # noqa: BLE001 — une exception non rattrapée est un 500 côté utilisateur
            rep = ReponseVide()
            erreurs.append(traceback.format_exc())
        finally:
            got_request_exception.disconnect(capter)
        duree = time.perf_counter() - debut
        self._juger(methode, url, corps, rep, duree, erreurs, geste, module or _module(url), attendu, gravite)
        return rep

    def get(self, url, params=None, **kw):
        return self.appel('GET', url, params, **kw)

    def post(self, url, corps=None, **kw):
        return self.appel('POST', url, corps if corps is not None else {}, **kw)

    def patch(self, url, corps, **kw):
        return self.appel('PATCH', url, corps, **kw)

    def put(self, url, corps, **kw):
        return self.appel('PUT', url, corps, **kw)

    def delete(self, url, params=None, **kw):
        return self.appel('DELETE', url, params, **kw)

    def tout(self, url, params=None, **kw):
        """Toutes les lignes d'une liste paginée (pages de 200)."""
        params = dict(params or {}, page_size=200, page=1)
        lignes = []
        while True:
            rep = self.get(url, params, **kw)
            donnees = _donnees(rep)
            if not isinstance(donnees, dict) or 'results' not in donnees:
                return donnees if isinstance(donnees, list) else lignes
            lignes += donnees['results']
            if not donnees.get('next'):
                return lignes
            params['page'] += 1

    # ── jugement ──────────────────────────────────────────────────────────
    def _juger(self, methode, url, corps, rep, duree, erreurs, geste, module, attendu, gravite):
        rapport, jour = self.sim.rapport, self.sim.horloge.jour
        rapport.chronometrer(methode, url, duree)
        statut = rep.status_code
        commun = dict(jour=jour, profil=self.username, geste=geste, methode=methode, url=url,
                      corps=corps if not hasattr(corps, 'read') else '(fichier)', statut=statut)
        if statut >= 500 or statut == 0:
            trace = erreurs[-1] if erreurs else _donnees(rep)
            titre = _titre_exception(trace) or f'Erreur {statut} sur {geste or url}'
            rapport.signaler('serveur', 'bloquant', module, titre, reponse=trace, **commun)
        elif attendu == 'ok' and statut >= 400:
            rapport.signaler('refus', gravite or 'majeur', module, f'{geste or url} refusé ({statut})',
                             reponse=_donnees(rep), **commun)
        elif attendu == 'refus' and statut < 400:
            rapport.signaler('manquant', gravite or 'majeur', module, f'Sonde acceptée : {geste}',
                             reponse=_donnees(rep), **commun)
        if duree > SEUIL_LENTEUR:
            rapport.signaler('lenteur', 'mineur', module, f'{methode} {_gabarit_court(url)} > {SEUIL_LENTEUR:.0f} s',
                             reponse=f'{duree:.2f} s', **commun)


def _donnees(rep):
    data = getattr(rep, 'data', None)
    if data is not None:
        return data
    try:
        return rep.json()
    except Exception:  # noqa: BLE001
        contenu = getattr(rep, 'content', b'')
        return contenu[:500].decode('utf-8', 'replace') if isinstance(contenu, bytes) else None


def donnees(rep):
    return _donnees(rep)


def ok(rep):
    return 200 <= rep.status_code < 300


def _module(url):
    morceaux = url.split('/')
    return morceaux[2] if len(morceaux) > 2 else 'core'


def _gabarit_court(url):
    import re
    return re.sub(r'/\d+(?=/|\.|$)', '/{id}', url.split('?')[0])


def _titre_exception(trace):
    if not isinstance(trace, str):
        return None
    lignes = [l for l in trace.strip().splitlines() if l.strip()]
    return lignes[-1][:160] if lignes else None
