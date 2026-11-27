"""Libellé de profil, prénom et année en cours renvoyés par /api/core/moi/ (barre du haut)."""
from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient

from core.models import Employe, Enseignant
from core.tests import fabriques as f
from edt.models import ReferentClasse
from scolarite.tests.fabriques import Monde, inscrit


class ProfilMoiTests(TestCase):
    def setUp(self):
        self.monde = Monde()
        self.client = APIClient()

    def moi(self, user):
        self.client.force_authenticate(user)
        return self.client.get('/api/core/moi/').data

    def compte(self, personne=None, **kw):
        user = User.objects.create_user(f'u{User.objects.count()}', password='x', **kw)
        if personne is not None:
            personne.user = user
            personne.save()
        return user

    def enseignant(self, nom='Ngoma', genre='M'):
        return Enseignant.objects.create(personne=f.personne(nom=nom, prenom='Paul', genre=genre),
                                         departement=self.monde.dep)

    def test_etudiante_avec_sa_classe_sans_l_annee(self):
        inscription = inscrit(self.monde.l1)
        data = self.moi(self.compte(inscription.etudiant.personne))
        self.assertEqual(data['profil'], 'Étudiante · L1 MIP')
        self.assertEqual(data['prenom'], 'Grâce')
        self.assertEqual(data['annee_courante'], '2026-2027')

    def test_enseignant_accorde_au_genre(self):
        self.assertEqual(self.moi(self.compte(self.enseignant().personne))['profil'], 'Enseignant')
        ens = self.enseignant('Mbemba', 'F')
        self.assertEqual(self.moi(self.compte(ens.personne))['profil'], 'Enseignante')

    def test_chef_de_departement_l_emporte(self):
        ens = self.enseignant()
        self.monde.dep.chef = ens
        self.monde.dep.save()
        ReferentClasse.objects.create(enseignant=ens).classes.add(self.monde.l1)
        self.assertEqual(self.moi(self.compte(ens.personne))['profil'], 'Chef de département · Informatique')

    def test_referent_de_classes(self):
        ens = self.enseignant('Nkounkou')
        ReferentClasse.objects.create(enseignant=ens).classes.add(self.monde.l1)
        self.assertEqual(self.moi(self.compte(ens.personne))['profil'], 'Référent de classes')

    def test_employe_sa_fonction(self):
        p = f.personne(nom='Bouanga', prenom='Jean', genre='M')
        Employe.objects.create(personne=p, fonction='chauffeur')
        self.assertEqual(self.moi(self.compte(p))['profil'], 'Chauffeur')

    def test_administrateur_sans_personne(self):
        data = self.moi(self.compte(is_superuser=True))
        self.assertEqual(data['profil'], 'Administrateur')
        self.assertIsNone(data['prenom'])

    def test_compte_sans_profil_connu(self):
        self.assertIsNone(self.moi(self.compte())['profil'])
