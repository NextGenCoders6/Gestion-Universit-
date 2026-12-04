"""Population simulée : identités plausibles et profils de comportement, tirés d'un `random.Random` donné."""
import unicodedata
from dataclasses import dataclass
from datetime import date, timedelta

NOMS = (
    'Bakala', 'Banzouzi', 'Batantou', 'Bayonne', 'Biyoudi', 'Boukaka', 'Boumba', 'Dianzinga', 'Diatsouika', 'Diba',
    'Ebondzo', 'Ekomba', 'Elenga', 'Gakosso', 'Ganga', 'Ibara', 'Ikonga', 'Itoua', 'Kanza', 'Kiminou', 'Kimpouni',
    'Kombo', 'Kouka', 'Loemba', 'Loubaki', 'Louzolo', 'Mabiala', 'Madzou', 'Mahoungou', 'Makaya', 'Malanda',
    'Massamba', 'Matondo', 'Mavoungou', 'Mayala', 'Mbemba', 'Mbon', 'Miakassissa', 'Milandou', 'Missamou',
    'Moukala', 'Moukoko', 'Moungounga', 'Mpassi', 'Mpika', 'Ndinga', 'Ngakosso', 'Ngoma', 'Ngouabi', 'Ngoulou',
    'Nguesso', 'Niangui', 'Nkaya', 'Nkodia', 'Nkounkou', 'Nsona', 'Ntsiba', 'Nzaba', 'Nzila', 'Obami', 'Obambi',
    'Okemba', 'Okiemy', 'Okombi', 'Ondongo', 'Opangault', 'Ossebi', 'Oyo', 'Samba', 'Sita', 'Tchicaya', 'Tsiba',
    'Tsoumou', 'Yengo', 'Yoka', 'Zinga',
)
PRENOMS_M = (
    'Aimé', 'Alain', 'Arsène', 'Bienvenu', 'Brice', 'Christ', 'Clovis', 'Daniel', 'Destin', 'Dieudonné', 'Eddy',
    'Fabrice', 'Fiacre', 'Florent', 'Franck', 'Gildas', 'Guy', 'Hervé', 'Jonas', 'Joseph', 'Junior', 'Lionel',
    'Marius', 'Merveil', 'Michel', 'Nathan', 'Patrick', 'Prince', 'Rodrigue', 'Serge', 'Stève', 'Trésor', 'Varel',
)
PRENOMS_F = (
    'Aline', 'Bénédicte', 'Carine', 'Chancelle', 'Clarisse', 'Dorcas', 'Élodie', 'Espérance', 'Exaucée', 'Fortunée',
    'Gloire', 'Grâce', 'Inès', 'Joëlle', 'Judith', 'Laetitia', 'Lydie', 'Merveille', 'Nadège', 'Naomi', 'Orphée',
    'Prisca', 'Rachel', 'Ruth', 'Sandrine', 'Sylvie', 'Tania', 'Vanessa', 'Victoire', 'Yolande',
)

# Profils de payeur des frais de scolarité (part de la population, comportement).
PROFILS_PAYEUR = (
    ('ponctuel', 0.50),       # paie chaque mensualité avant son échéance
    ('retard', 0.25),         # paie avec 1 à 2 mois de retard
    ('gros_versements', 0.15),  # paie par trimestre
    ('boursier', 0.05),       # bourse 50 %, paie ponctuellement le reste
    ('mauvais', 0.05),        # paie la première mensualité puis presque plus rien
)


def _ascii(texte):
    return unicodedata.normalize('NFKD', texte).encode('ascii', 'ignore').decode().lower().replace(' ', '')


@dataclass
class Identite:
    nom: str
    prenom: str
    genre: str
    date_naissance: date
    lieu_naissance: str
    email: str


class Population:
    LIEUX = ('Brazzaville', 'Pointe-Noire', 'Dolisie', 'Nkayi', 'Owando', 'Ouesso', 'Madingou', 'Sibiti', 'Impfondo')

    def __init__(self, rng):
        self.rng = rng
        self.emails = set()

    def identite(self, age_min, age_max, domaine, reference):
        genre = self.rng.choice('MF')
        prenom = self.rng.choice(PRENOMS_M if genre == 'M' else PRENOMS_F)
        nom = self.rng.choice(NOMS)
        age_jours = self.rng.randint(age_min * 365 + 30, age_max * 365 - 30)
        naissance = reference - timedelta(days=age_jours)
        base = f'{_ascii(prenom)}.{_ascii(nom)}'
        email, n = f'{base}@{domaine}', 1
        while email in self.emails:
            n += 1
            email = f'{base}{n}@{domaine}'
        self.emails.add(email)
        return Identite(nom, prenom, genre, naissance, self.rng.choice(self.LIEUX), email)

    def profil_payeur(self):
        tirage, cumul = self.rng.random(), 0.0
        for nom, part in PROFILS_PAYEUR:
            cumul += part
            if tirage < cumul:
                return nom
        return PROFILS_PAYEUR[0][0]

    def niveau_scolaire(self):
        """Niveau propre à l'étudiant (moyenne attendue sur 20)."""
        return min(17.0, max(5.0, self.rng.gauss(11.0, 2.6)))

    def note(self, niveau, ecart=3.0):
        return round(min(20.0, max(0.0, self.rng.gauss(niveau, ecart))) * 4) / 4
