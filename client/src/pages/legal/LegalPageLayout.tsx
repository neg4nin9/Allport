import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftIcon as ArrowLeft } from '@phosphor-icons/react';

interface LegalPageLayoutProps {
  title: string;
  intro?: string;
  updatedAt: string;
  children: ReactNode;
}

export default function LegalPageLayout({
  title,
  intro,
  updatedAt,
  children,
}: LegalPageLayoutProps) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-surface-sunken text-ink antialiased selection:bg-success-tint-strong selection:text-brand-deep-text">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link
            to="/"
            className="flex items-center gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface text-ink">
              <img src="/brainstem-logo.svg" alt="Logo" className="h-5 w-5 opacity-90" />
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-sm font-semibold tracking-[0.2em] text-ink">
                ALLPORT
              </span>
              <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-ink-ghost">
                Clínica &amp; Terapia
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="pressable group inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" weight="regular" />
            Volver
          </button>
        </div>
      </header>

      <main className="route-enter mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="border-b border-line pb-6">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-ink-faint">
            Información legal
          </p>
          <h1 className="mt-2 font-serif text-3xl leading-tight tracking-tight text-ink">
            {title}
          </h1>
          {intro && (
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-muted">
              {intro}
            </p>
          )}
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-ghost">
            Última actualización: {updatedAt}
          </p>
        </div>

        <div className="legal-prose stagger-list mt-8 space-y-8">{children}</div>

        <nav className="mt-12 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-6 text-xs text-ink-muted">
          <Link to="/privacidad" className="rounded hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
            Privacidad
          </Link>
          <Link to="/terminos" className="rounded hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
            Términos
          </Link>
          <Link to="/cookies" className="rounded hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
            Cookies
          </Link>
        </nav>
      </main>
    </div>
  );
}

interface LegalSectionProps {
  title: string;
  children: ReactNode;
}

export function LegalSection({ title, children }: LegalSectionProps) {
  return (
    <section>
      <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">{title}</h2>
      <div className="mt-2.5 space-y-3 text-sm leading-relaxed text-ink-soft">{children}</div>
    </section>
  );
}
