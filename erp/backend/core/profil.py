"""Libellé du profil, affiché sous le nom dans la barre du haut : « Étudiante · L1 MIP »,
« Chef de département · Informatique », « Chauffeur »…

Registre de fonctions `(user) -> str | None`, chacune avec une priorité : la plus petite
priorité qui répond l'emporte. Le socle enregistre chef, enseignant, employé et
administrateur ; les modules ajoutent les leurs dans `AppConfig.ready()` (Scolarité :
l'étudiant et sa classe ; EDT : le référent de classes).
"""

DESCRIPTIONS = []  # [(priorite, fonction)], trié par priorité

PRIORITE_CHEF = 10
PRIORITE_REFERENT = 20
PRIORITE_ENSEIGNANT = 30
PRIORITE_ETUDIANT = 40
PRIORITE_EMPLOYE = 50
PRIORITE_ADMINISTRATEUR = 90


def enregistrer(priorite, fonction):
    if all(f is not fonction for _, f in DESCRIPTIONS):
        DESCRIPTIONS.append((priorite, fonction))
        DESCRIPTIONS.sort(key=lambda entree: entree[0])


def personne_de(user):
    return getattr(user, 'personne', None) if user and user.pk else None


def accorde(personne, masculin, feminin):
    """Forme accordée au genre de la personne (masculin par défaut)."""
    return feminin if personne is not None and personne.genre == 'F' else masculin


def _chef(user):
    enseignant = getattr(personne_de(user), 'enseignant', None)
    departement = enseignant.departements_diriges.order_by('libelle').first() if enseignant else None
    return f'Chef de département · {departement.libelle}' if departement else None


def _enseignant(user):
    personne = personne_de(user)
    return accorde(personne, 'Enseignant', 'Enseignante') if hasattr(personne, 'enseignant') else None


def _employe(user):
    employe = getattr(personne_de(user), 'employe', None)
    return employe.fonction_libelle if employe else None


def _administrateur(user):
    return 'Administrateur' if user.is_superuser else None


for _priorite, _fonction in [(PRIORITE_CHEF, _chef), (PRIORITE_ENSEIGNANT, _enseignant),
                             (PRIORITE_EMPLOYE, _employe), (PRIORITE_ADMINISTRATEUR, _administrateur)]:
    enregistrer(_priorite, _fonction)


def libelle_profil(user):
    for _, fonction in DESCRIPTIONS:
        libelle = fonction(user)
        if libelle:
            return libelle
    return None
