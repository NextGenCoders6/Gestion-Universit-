"""Libellé de profil de l'étudiant (barre du haut) : « Étudiante · L1 MIP » ; enregistré dans scolarite.apps."""
from core.models import AnneeAcademique
from core.profil import accorde, personne_de


def profil_etudiant(user):
    personne = personne_de(user)
    etudiant = getattr(personne, 'etudiant', None)
    if etudiant is None:
        return None
    libelle = accorde(personne, 'Étudiant', 'Étudiante')
    annee = AnneeAcademique.courante()
    inscription = (etudiant.inscriptions.filter(annee=annee, statut='active').select_related('classe').first()
                   if annee else None)
    # Classe sans l'année (« L1 MIP — 2026-2027 » → « L1 MIP ») : l'année est affichée à part.
    return f'{libelle} · {inscription.classe.libelle.split(" — ")[0]}' if inscription else libelle
