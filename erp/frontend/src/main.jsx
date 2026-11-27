import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { router } from '@/app/router';
import ErrorBoundary from '@/components/ErrorBoundary';
import { queryClient } from '@/lib/queryClient';
// Inter servie avec l'application (pas d'appel à Google Fonts au chargement).
// Axe de taille optique : les grands corps (titres, chiffres des tuiles) prennent le dessin « Display » d'Inter.
import '@fontsource-variable/inter/opsz.css';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </ErrorBoundary>,
);
