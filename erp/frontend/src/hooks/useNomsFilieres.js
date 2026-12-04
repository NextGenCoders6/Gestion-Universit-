/**
 * Noms complets des filières, tirés du référentiel (lisible par tout compte connecté).
 * `nomFiliere('L2', 'BIO')` → « Biologie » ; en L1 le portail garde son sigle (BCG, MIP, ECO…),
 * plus parlant que son nom long. Sans nom connu, le sigle.
 * `nomClasse('L2 BIO — 2026-2027')` → « L2 Biologie » (sans l'année, déjà dans la barre du haut).
 * `faculteDe('L1', 'MIP')` → { code: 'FST', nom: 'Faculté des Sciences et Techniques' } : la faculté d'une classe
 * connue seulement par son libellé (portail en L1, filière ensuite) ; null si inconnue.
 */
import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAllPages } from '@/api/client';
import { classeCourte } from '@/lib/classe';

export function useNomsFilieres() {
  const referentiel = useQuery({ queryKey: ['core', 'filieres', 'noms'], queryFn: () => fetchAllPages('/core/filieres/'), staleTime: 30 * 60 * 1000 });
  const portails = useQuery({ queryKey: ['core', 'portails', 'noms'], queryFn: () => fetchAllPages('/core/portails/'), staleTime: 30 * 60 * 1000 });
  const facultes = useQuery({ queryKey: ['core', 'facultes', 'noms'], queryFn: () => fetchAllPages('/core/facultes/'), staleTime: 30 * 60 * 1000 });
  const noms = useMemo(() => Object.fromEntries((referentiel.data ?? []).map((f) => [f.code, f.nom])), [referentiel.data]);
  const faculteDe = useMemo(() => {
    const nomsFac = Object.fromEntries((facultes.data ?? []).map((f) => [f.code, f.nom]));
    const parFiliere = Object.fromEntries((referentiel.data ?? []).map((f) => [f.code, f.faculte_code]));
    const parPortail = Object.fromEntries((portails.data ?? []).map((p) => [p.code, p.faculte_code]));
    return (niveau, code) => {
      const fac = (niveau === 'L1' ? parPortail[code] : parFiliere[code]) ?? parFiliere[code] ?? parPortail[code];
      return fac ? { code: fac, nom: nomsFac[fac] ?? fac } : null;
    };
  }, [referentiel.data, portails.data, facultes.data]);
  const nomFiliere = useCallback((niveau, code) => (niveau !== 'L1' && noms[code]) || code, [noms]);
  const nomClasse = useCallback((libelle) => {
    const court = classeCourte(libelle) ?? '';
    const [, niveau, code] = court.match(/^([A-Z]\d)\s+(.+)$/) ?? [];
    return niveau ? `${niveau} ${nomFiliere(niveau, code)}` : court;
  }, [nomFiliere]);
  return { nomFiliere, nomClasse, faculteDe };
}
