/** Accès rapides du launchpad : une puce cliquable par raccourci, avec l'icône de l'écran visé. */
import { Link } from 'react-router-dom';

export default function AccesRapides({ liens }) {
  if (!liens.length) return null;
  return (
    <nav aria-label="Accès rapides" className="space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Accès rapides</h2>
      <ul className="flex flex-wrap gap-2">
        {liens.map(({ to, libelle, icone: Icone }) => (
          <li key={to}>
            <Link to={to}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              {Icone && <Icone aria-hidden="true" className="size-4 text-primary" />}
              {libelle}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
