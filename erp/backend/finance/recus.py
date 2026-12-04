"""Reçus PDF : paiement de frais, paiement de paie, opération manuelle."""
from django.template.loader import render_to_string
from django.utils import timezone

from core.documents import logo_data_uri, rendre_pdf
from core.models import ParametresEtablissement
from finance.models import MODES_PAIEMENT


def fcfa(valeur):
    return f'{valeur:,.0f}'.replace(',', ' ')


_UNITES = ('zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize '
           'dix-sept dix-huit dix-neuf').split()
_DIZAINES = {2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante'}


def _moins_de_cent(n):
    if n < 20:
        return _UNITES[n]
    d, u = divmod(n, 10)
    if d in (7, 9):                                  # soixante-dix…, quatre-vingt-dix…
        base = 'soixante' if d == 7 else 'quatre-vingt'
        return f'{base} et onze' if n == 71 else f'{base}-{_UNITES[10 + u]}'
    base = 'quatre-vingt' if d == 8 else _DIZAINES[d]
    if u == 0:
        return 'quatre-vingts' if d == 8 else base
    return f'{base} et un' if u == 1 and d != 8 else f'{base}-{_UNITES[u]}'


def _moins_de_mille(n):
    c, reste = divmod(n, 100)
    if c == 0:
        return _moins_de_cent(reste)
    cent = 'cent' if c == 1 else f'{_UNITES[c]} cent' + ('s' if reste == 0 else '')
    return cent if reste == 0 else f'{cent} {_moins_de_cent(reste)}'


def en_lettres(valeur):
    """Montant entier en toutes lettres (orthographe traditionnelle) : 1 250 000 → « un million deux cent cinquante mille »."""
    n = int(abs(valeur))
    if n == 0:
        return 'zéro'
    mots = []
    for taille, nom in ((10 ** 9, 'milliard'), (10 ** 6, 'million')):
        q, n = divmod(n, taille)
        if q:
            mots.append(f'{en_lettres(q)} {nom}{"s" if q > 1 else ""}')
    q, n = divmod(n, 1000)
    if q:
        # « mille » est invariable ; devant lui, « cents » et « vingts » perdent leur s (deux cent mille).
        milliers = _moins_de_mille(q)
        if milliers.endswith(('cents', 'vingts')):
            milliers = milliers[:-1]
        mots.append('mille' if q == 1 else f'{milliers} mille')
    if n:
        mots.append(_moins_de_mille(n))
    return ' '.join(mots)


def _majuscule(texte):
    return texte[:1].upper() + texte[1:]


def _nom(utilisateur):
    if not utilisateur:
        return None
    personne = getattr(utilisateur, 'personne', None)
    return personne.nom_complet if personne else utilisateur.get_full_name() or utilisateur.get_username()


def _commun(operation, par, montant):
    return {'operation': operation, 'parametres': ParametresEtablissement.get(), 'emis_le': timezone.now(),
            'par': _nom(par), 'montant': fcfa(abs(montant)),
            'montant_lettres': _majuscule(f'{en_lettres(montant)} francs CFA')}


def _situation(du, paye, reste):
    return [('Montant dû', fcfa(du)), ('Total payé', fcfa(paye)), ('Reste à payer', fcfa(reste))]


def contexte_paiement_etudiant(p):
    from finance.models import FraisScolarite
    dossier = FraisScolarite.objects.select_related('inscription__etudiant__personne', 'inscription__classe').get(
        pk=p.dossier_id)
    i = dossier.inscription
    return {
        **_commun(p.operation, p.par, p.montant), 'titre': 'Frais de scolarité', 'nature': 'Reçu de paiement',
        'libelle_montant': 'Montant reçu',
        'annule': p.annule, 'motif_annulation': p.motif_annulation, 'reste': dossier.reste, 'solde': dossier.reste <= 0,
        'partie': ('Reçu de', i.etudiant.personne.nom_complet),
        'lignes': [('Matricule', i.etudiant.matricule), ('Classe', i.classe.libelle),
                   ('Mode de paiement', dict(MODES_PAIEMENT)[p.mode]), ('Référence', p.reference or '—')],
        'situation': _situation(dossier.montant_du, dossier.montant_paye, dossier.reste),
    }


def contexte_paiement_paie(p):
    from finance.paie import libelle_paie
    from finance.models import Paie
    paie = Paie.objects.select_related('personne', 'vacation__affectation__ec', 'vacation__affectation__classe').get(
        pk=p.paie_id)
    return {
        **_commun(p.operation, p.par, p.montant), 'titre': 'Paie', 'nature': 'Reçu de paiement',
        'libelle_montant': 'Montant versé',
        'annule': p.annule, 'motif_annulation': p.motif_annulation, 'solde': paie.reste <= 0,
        'partie': ('Versé à', paie.personne.nom_complet),
        'lignes': [('Objet', libelle_paie(paie)), ('Mode de paiement', dict(MODES_PAIEMENT)[p.mode]),
                   ('Référence', p.reference or '—')],
        'situation': _situation(paie.montant_du, paie.montant_paye, paie.reste),
    }


def contexte_operation(op):
    from finance.models import Operation
    annulee = Operation.objects.filter(annule=op).first()
    return {
        **_commun(op, op.par, op.montant), 'titre': 'Recette' if op.montant > 0 else 'Dépense', 'nature': 'Reçu',
        'libelle_montant': 'Montant reçu' if op.montant > 0 else 'Montant versé',
        'annule': annulee is not None, 'motif_annulation': annulee.libelle if annulee else '',
        'partie': ('Objet', op.libelle), 'lignes': [('Catégorie', op.get_categorie_display())], 'situation': [],
    }


def html_recu(gabarit, contexte):
    return render_to_string(gabarit, {'logo': logo_data_uri(), **contexte})


def recu_paiement_etudiant(p):
    return rendre_pdf('finance/recu_etudiant.html', contexte_paiement_etudiant(p))


def recu_paiement_paie(p):
    return rendre_pdf('finance/recu_paie.html', contexte_paiement_paie(p))


def recu_operation(op):
    return rendre_pdf('finance/recu_operation.html', contexte_operation(op))
