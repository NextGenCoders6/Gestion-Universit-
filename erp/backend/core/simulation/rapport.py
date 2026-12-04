"""Collecte des anomalies de la simulation et rendu du rapport Markdown."""
import json
import re
import statistics
from collections import defaultdict
from dataclasses import dataclass, field

GRAVITES = ('bloquant', 'majeur', 'mineur')
CATEGORIES = {
    'serveur': 'Erreur serveur (5xx)',
    'refus': 'Refus injustifié',
    'manquant': 'Refus manquant (sonde négative acceptée)',
    'incoherence': 'Incohérence de données',
    'lenteur': 'Lenteur',
    'parcours': 'Écart de parcours (geste impossible par l’API)',
    'message': 'Message d’erreur peu clair',
}
SEUIL_LENTEUR = 2.0


def _extrait(valeur, limite=600):
    if valeur is None:
        return ''
    texte = valeur if isinstance(valeur, str) else json.dumps(valeur, ensure_ascii=False, default=str)
    return texte if len(texte) <= limite else texte[:limite] + '…'


def _gabarit(url):
    """/api/finance/frais/123/encaisser/ → /api/finance/frais/{id}/encaisser/ (regroupement)."""
    return re.sub(r'/\d+(?=/|\.|$)', '/{id}', url.split('?')[0])


@dataclass
class Anomalie:
    categorie: str
    gravite: str
    module: str
    titre: str
    jour: object = None
    profil: str = ''
    geste: str = ''
    methode: str = ''
    url: str = ''
    corps: object = None
    statut: int | None = None
    reponse: object = None
    occurrences: int = 1
    exemples_jours: list = field(default_factory=list)

    def cle(self):
        return (self.categorie, self.module, self.methode, _gabarit(self.url), self.statut, self.titre)


class Rapport:
    def __init__(self):
        self.anomalies = {}
        self.temps = defaultdict(list)
        self.sondes = []
        self.compteurs = defaultdict(int)
        self.phases = []

    # ── collecte ──────────────────────────────────────────────────────────
    def signaler(self, categorie, gravite, module, titre, **details):
        anomalie = Anomalie(categorie, gravite, module, titre, **details)
        cle = anomalie.cle()
        if cle in self.anomalies:
            existante = self.anomalies[cle]
            existante.occurrences += 1
            if len(existante.exemples_jours) < 5 and anomalie.jour not in existante.exemples_jours:
                existante.exemples_jours.append(anomalie.jour)
        else:
            anomalie.exemples_jours = [anomalie.jour]
            self.anomalies[cle] = anomalie
        return anomalie

    def chronometrer(self, methode, url, duree):
        self.temps[f'{methode} {_gabarit(url)}'].append(duree)
        self.compteurs['requetes'] += 1

    def sonde(self, nom, jour, refusee, detail=''):
        self.sondes.append({'nom': nom, 'jour': jour, 'ok': refusee, 'detail': detail})

    def compter(self, nom, n=1):
        self.compteurs[nom] += n

    def phase(self, nom, duree):
        self.phases.append((nom, duree))

    # ── rendu ─────────────────────────────────────────────────────────────
    def par_gravite(self):
        return {g: sorted((a for a in self.anomalies.values() if a.gravite == g),
                          key=lambda a: (a.module, a.categorie, -a.occurrences)) for g in GRAVITES}

    def markdown(self, contexte):
        lignes = [f"# Rapport de simulation — année {contexte['annee']}", '']
        lignes += [f"- Graine : `{contexte['graine']}` · effectif visé : {contexte['effectif']} étudiants",
                   f"- Période simulée : {contexte['debut']} → {contexte['fin']}",
                   f"- Durée réelle : {contexte['duree']}",
                   f"- Requêtes API : {self.compteurs['requetes']}", '']
        groupes = self.par_gravite()
        lignes += ['## Résumé', '', '| Gravité | Anomalies distinctes | Occurrences |', '|---|---|---|']
        for g in GRAVITES:
            lignes.append(f'| {g} | {len(groupes[g])} | {sum(a.occurrences for a in groupes[g])} |')
        lignes += ['', '### Volumes produits', '']
        for nom, n in sorted(self.compteurs.items()):
            if nom != 'requetes':
                lignes.append(f'- {nom} : {n}')
        echecs = [s for s in self.sondes if not s['ok']]
        lignes += ['', f"### Sondes négatives : {len(self.sondes) - len(echecs)}/{len(self.sondes)} refusées comme attendu", '']

        for g in GRAVITES:
            if not groupes[g]:
                continue
            lignes += ['', f'## Anomalies — {g}', '']
            for i, a in enumerate(groupes[g], 1):
                lignes += [f"### {g[0].upper()}{i}. [{a.module}] {a.titre}", '',
                           f"- Type : {CATEGORIES.get(a.categorie, a.categorie)}",
                           f"- Occurrences : {a.occurrences} (ex. {', '.join(str(j) for j in a.exemples_jours if j)})"]
                if a.profil:
                    lignes.append(f'- Profil : `{a.profil}`')
                if a.geste:
                    lignes.append(f'- Geste : {a.geste}')
                if a.url:
                    lignes.append(f'- Requête : `{a.methode} {a.url}` → {a.statut}')
                if a.corps not in (None, '', {}):
                    lignes += ['- Corps envoyé :', '', '```json', _extrait(a.corps, 800), '```']
                if a.reponse not in (None, ''):
                    lignes += ['- Réponse :', '', '```', _extrait(a.reponse, 1200), '```']
                lignes.append('')

        lignes += ['', '## Sondes négatives', '', '| Sonde | Jour | Résultat | Détail |', '|---|---|---|---|']
        for s in self.sondes:
            lignes.append(f"| {s['nom']} | {s['jour']} | {'refusée ✔' if s['ok'] else '**acceptée ✘**'} | "
                          f"{_extrait(s['detail'], 120).replace('|', '/')} |")

        lignes += ['', '## Temps de réponse par endpoint', '',
                   '| Endpoint | Appels | Moyenne (ms) | Max (ms) |', '|---|---|---|---|']
        for nom, durees in sorted(self.temps.items(), key=lambda kv: -max(kv[1])):
            lignes.append(f'| `{nom}` | {len(durees)} | {statistics.mean(durees) * 1000:.0f} | {max(durees) * 1000:.0f} |')

        lignes += ['', '## Durée des phases', '']
        for nom, duree in self.phases:
            lignes.append(f'- {nom} : {duree:.1f} s')
        return '\n'.join(lignes) + '\n'
