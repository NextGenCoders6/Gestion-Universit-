"""Grille hebdomadaire des cours : chaque EC d'une classe reçoit des créneaux de 2 h, sans conflit
d'enseignant ni de classe, au plus 3 créneaux (6 h) par jour et par classe, jusqu'à épuiser son quota
(crédits × 12 h, réparti CM/TD/TP comme les heures de l'EC : 3/2/1 créneaux par crédit)."""
import math
from dataclasses import dataclass, field
from datetime import time

# Mêmes créneaux que seed_edt.CRENEAUX : 2 h chacun, hors pauses 11:00-11:15 et 13:15-14:15.
CRENEAUX = ((time(9, 0), time(11, 0)), (time(11, 15), time(13, 15)), (time(14, 15), time(16, 15)))
JOURS = range(6)  # lundi → samedi
HEURES_PAR_CRENEAU = 2


@dataclass
class Cours:
    """Un EC enseigné dans une classe par un enseignant, avec ses créneaux restants par type."""
    ec: int
    classe: int
    enseignant: int
    restants: dict  # {'CM': n, 'TD': n, 'TP': n} en créneaux
    par_semaine: int = 1
    places: list = field(default_factory=list)  # [(jour, indice_creneau)]

    @property
    def total_restant(self):
        return sum(self.restants.values())

    def prochain_type(self):
        for type_seance in ('CM', 'TD', 'TP'):
            if self.restants[type_seance] > 0:
                return type_seance
        return None


def creneaux_par_type(credits):
    return {'CM': 3 * credits, 'TD': 2 * credits, 'TP': credits}


@dataclass
class Grille:
    cours: list
    occupe_classe: set
    occupe_ens: set
    non_places: list

    def creneau_libre(self, classe, enseignant, jours=(5, 4, 3)):
        """Un créneau (jour, indice) libre pour la classe et l'enseignant, pour un report."""
        for jour in jours:
            for indice in range(len(CRENEAUX)):
                if (classe, jour, indice) not in self.occupe_classe and (enseignant, jour, indice) not in self.occupe_ens:
                    return jour, indice
        return None


def planifier(cours, semaines, rng):
    """Place les créneaux hebdomadaires de chaque cours. `semaines` : semaines d'enseignement de la période."""
    occupe_classe, occupe_ens = set(), set()
    places = [(j, c) for j in JOURS for c in range(len(CRENEAUX))]
    for cr in sorted(cours, key=lambda c: -c.total_restant):
        cr.par_semaine = max(1, math.ceil(cr.total_restant / max(1, semaines)))
        ordre = places[:]
        rng.shuffle(ordre)
        for jour, indice in ordre:
            if len(cr.places) >= cr.par_semaine:
                break
            if (cr.classe, jour, indice) in occupe_classe or (cr.enseignant, jour, indice) in occupe_ens:
                continue
            if any(p[0] == jour for p in cr.places):  # au plus un créneau par jour pour un même EC
                continue
            cr.places.append((jour, indice))
            occupe_classe.add((cr.classe, jour, indice))
            occupe_ens.add((cr.enseignant, jour, indice))
    return Grille(cours, occupe_classe, occupe_ens, [c for c in cours if len(c.places) < c.par_semaine])


def seances_de_la_semaine(cours, lundi, jours_feries=()):
    """Séances à créer pour la semaine du `lundi` : (cours, date, debut, fin, type) ; consomme les quotas."""
    from datetime import timedelta
    seances = []
    for cr in cours:
        for jour, indice in sorted(cr.places):
            type_seance = cr.prochain_type()
            if type_seance is None:
                break
            jour_date = lundi + timedelta(days=jour)
            if jour_date in jours_feries:
                continue
            debut, fin = CRENEAUX[indice]
            cr.restants[type_seance] -= 1
            seances.append((cr, jour_date, debut, fin, type_seance))
    return seances
