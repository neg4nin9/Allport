import { Link } from 'react-router-dom';
import { CompassIcon as Compass, SquaresFourIcon as SquaresFour, ArrowLeftIcon as ArrowLeft } from '@phosphor-icons/react';
import { usePageMeta } from '../hooks/usePageMeta';

export default function NotFoundPage() {
  usePageMeta(
    'Página no encontrada',
    'La página que buscas no existe o ha sido movida. Vuelve al inicio de Allport.'
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-sunken px-5 py-12 text-ink antialiased selection:bg-success-tint-strong selection:text-brand-deep-text">
      <div className="route-enter w-full max-w-lg rounded-lg border border-line border-t-2 border-t-brand-border/70 bg-surface p-8 text-center sm:p-10">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
          <Compass className="h-6 w-6" weight="regular" />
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
            className="primary-action pressable w-full sm:w-auto"
          >
            <SquaresFour className="h-4 w-4" weight="regular" />
            Ir al dashboard
          </Link>
          <Link
            to="/pacientes"
            className="secondary-action pressable w-full sm:w-auto"
          >
            <ArrowLeft className="h-4 w-4" weight="regular" />
            Ver pacientes
          </Link>
        </div>
      </div>
    </div>
  );
}
