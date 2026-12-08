import { Link } from 'react-router-dom';
import { Compass, LayoutDashboard, ArrowLeft } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta';

/**
 * Página 404 pública: se muestra para cualquier ruta inexistente, dentro o
 * fuera de la sesión, conservando la identidad visual de Allport.
 */
export default function NotFoundPage() {
  usePageMeta(
    'Página no encontrada',
    'La página que buscas no existe o ha sido movida. Vuelve al inicio de Allport.'
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-sunken px-5 py-12 text-ink antialiased selection:bg-success-tint-strong selection:text-brand-deep-text">
      <div className="w-full max-w-lg rounded-lg border border-line border-t-2 border-t-brand-border/70 bg-surface p-8 text-center sm:p-10">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
          <Compass className="h-6 w-6" strokeWidth={1.75} />
        </div>

        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-ghost">
          Error 404
        </p>
        <h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-ink">
          Página no encontrada
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-muted">
          La ruta que intentas abrir no existe, cambió de nombre o ya no está
          disponible. Puedes volver al panel principal para continuar.
        </p>

        <div className="mt-7 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
          <Link
            to="/dashboard"
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] sm:w-auto"
          >
            <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} />
            Ir al dashboard
          </Link>
          <Link
            to="/pacientes"
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:w-auto"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Ver pacientes
          </Link>
        </div>
      </div>
    </div>
  );
}
