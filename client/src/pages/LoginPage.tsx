import { useState, type FormEvent } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  usePageMeta(
    'Iniciar sesión',
    'Accede a Allport, la plataforma de gestión clínica para profesionales de la salud mental.'
  );
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password.trim()) {
      setError('Ingresa tu correo electrónico y contraseña.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(from, { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al iniciar sesión';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface-sunken text-ink antialiased selection:bg-success-tint-strong selection:text-brand-deep-text lg:flex">
      {/* ------------------------------------------------------------------ */}
      {/*  Portada de cuaderno — contexto de marca clínica                    */}
      {/* ------------------------------------------------------------------ */}
      <section className="relative hidden overflow-hidden border-r border-line-soft bg-surface-muted lg:flex lg:w-[46%] lg:flex-col lg:justify-between lg:px-14 lg:py-12 xl:px-16">
        {/* Renglones tenues de papel + margen editorial */}
        <div
          aria-hidden="true"
          className="paper-rules pointer-events-none absolute inset-0 opacity-70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-12 w-px bg-surface-chip xl:left-14"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-12 w-[2px] bg-[#3F5E4D]/25 xl:left-14"
        />

        {/* Cabecera de marca */}
        <div className="relative z-10 flex items-start justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface text-ink">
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
          </div>
          <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint tabular-nums">
            Registro 001
          </span>
        </div>

        {/* Propuesta editorial */}
        <div className="relative z-10 max-w-md py-10">
          <div className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-ink-soft">
            - Entorno clínico seguro
          </div>

          <h2 className="mt-5 font-serif text-[2.35rem] leading-[1.14] tracking-tight text-ink xl:text-[2.6rem]">
            Gestión clínica rigurosa, serena y estructurada.
          </h2>

          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-ink-brown">
            Plataforma diseñada para la práctica terapéutica diaria: seguimiento
            longitudinal, notas SOAP precisas y confidencialidad en cada consulta.
          </p>
        </div>

        {/* Pie de portada */}
        <div className="relative z-10">
          <div className="grid grid-cols-3 gap-6 border-t border-line-strong pt-5">
            <div>
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                SOAP
              </p>
              <p className="mt-1.5 text-[11px] leading-snug text-ink-ghost">
                Evolución clínica estructurada
              </p>
            </div>
            <div>
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                Agenda
              </p>
              <p className="mt-1.5 text-[11px] leading-snug text-ink-ghost">
                Control de citas y estados
              </p>
            </div>
            <div>
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                Expedientes
              </p>
              <p className="mt-1.5 text-[11px] leading-snug text-ink-ghost">
                Historial y notas al margen
              </p>
            </div>
          </div>

          <p className="mt-6 flex items-center gap-2 text-[11px] leading-snug text-ink-ghost">
            Cumplimiento con directrices de privacidad y protección de datos médicos.
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/*  Hoja de acceso — formulario                                        */}
      {/* ------------------------------------------------------------------ */}
      <main className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[26rem]">
          {/* Marca en móvil */}
          <div className="mb-8 flex items-center justify-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface text-ink">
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
          </div>

          <div className="rounded-lg border border-line bg-surface p-7 sm:p-8">
            <div className="border-b border-line-soft pb-5">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-ink-faint">
                Acceso
              </p>
              <h1 className="mt-2 text-xl font-semibold tracking-tight text-ink">
                Acceso al consultorio
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Ingresa tus credenciales profesionales para continuar.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted"
                >
                  Correo Electrónico
                </label>
                <div className="group relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text"
                    strokeWidth={1.75}
                  />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="profesional@clinica.com"
                    className="w-full rounded-md border border-line-strong bg-surface py-2.5 pl-10 pr-3.5 text-sm text-ink
                               placeholder:text-ink-faint transition-colors
                               hover:border-line-emphasis
                               focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20
                               disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-faint"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted"
                >
                  Contraseña
                </label>
                <div className="group relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text"
                    strokeWidth={1.75}
                  />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-md border border-line-strong bg-surface py-2.5 pl-10 pr-11 text-sm text-ink
                               placeholder:text-ink-faint transition-colors
                               hover:border-line-emphasis
                               focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20
                               disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-faint"
                    disabled={isSubmitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink active:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                    tabIndex={-1}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA]
                             transition-colors hover:bg-[#35503F] active:bg-[#2E4739]
                             focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface
                             disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                      <span>Verificando credenciales…</span>
                    </>
                  ) : (
                    'Ingresar al consultorio'
                  )}
                </button>
              </div>
            </form>

            <div className="mt-6 flex items-center gap-2 border-t border-line-soft pt-4 text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              <span className="h-1 w-1 rounded-full bg-[#3F5E4D]/70" />
              <span>Uso interno · Información confidencial</span>
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-ink-faint">
            Allport © {new Date().getFullYear()} — Plataforma de Gestión Clínica
            Especializada.
          </p>
        </div>
      </main>
    </div>
  );
}
