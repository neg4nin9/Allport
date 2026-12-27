import { ErrorPopover, SubmitAction, handleFormInvalid } from '../components/ui/FormFeedback';
import { useState, type FormEvent } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { usePageMeta } from '../hooks/usePageMeta';
import LoginBackdrop from '../components/login/LoginBackdrop';
import { EnvelopeSimpleIcon as EnvelopeSimple, LockIcon as Lock, EyeIcon as Eye, EyeSlashIcon as EyeSlash } from '@phosphor-icons/react';
import { LoadingSpinner } from '../components/ui/Loading';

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
  const [keepSignedIn, setKeepSignedIn] = useState(false);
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
    <div className="min-h-screen  bg-surface-sunken text-ink antialiased selection:bg-success-tint-strong selection:text-brand-deep-text lg:flex">
      <section className="relative hidden items-center justify-center overflow-hidden bg-[#284B3D] px-12 text-[#F5F2EA] lg:flex lg:w-1/2 xl:w-3/5 xl:px-16">
        <LoginBackdrop />
        <div className="relative z-10 flex items-center gap-4">
          <img
            src="/brainstem-logo.svg"
            alt=""
            aria-hidden="true"
            className="h-16 w-16 brightness-0 invert"
          />
          <div>
            <p className="text-2xl font-semibold tracking-[0.18em]">ALLPORT</p>
            <p className="mt-1 text-base text-[#D4DED5]">Clínica &amp; Terapia</p>
          </div>
        </div>
      </section>

      <main className="flex flex-1 items-center justify-center px-6 py-12 sm:px-8">
        <div className="w-full max-w-[25rem]">
          <div className="mb-10 flex items-center justify-center gap-3 lg:hidden">
            <img
              src="/brainstem-logo.svg"
              alt=""
              aria-hidden="true"
              className="h-9 w-9 dark:invert"
            />
            <div>
              <p className="text-sm font-semibold tracking-[0.18em] text-ink">ALLPORT</p>
              <p className="mt-0.5 text-xs text-ink-muted">Clínica &amp; Terapia</p>
            </div>
          </div>

          <div>
            <div className="mb-8">
              <h1 className="text-3xl font-semibold tracking-tight text-ink">
                Iniciar sesión
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Ingresa con tu correo y contraseña.
              </p>
            </div>

            <div className="mt-6" aria-live="polite">
              <ErrorPopover message={error || ''} />
            </div>

            <form
              onInvalidCapture={(event) => handleFormInvalid(event, setError)}
              onChangeCapture={() => { if (error) setError(''); }}
              onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-medium text-ink-soft"
                >
                  Correo electrónico
                </label>
                <div className="group relative">
                  <EnvelopeSimple
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text"
                    weight="regular"
                  />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="profesional@clinica.com"
                    className="w-full rounded-md border border-line-strong bg-surface py-3 pl-10 pr-3.5 text-sm text-ink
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
                  className="mb-2 block text-sm font-medium text-ink-soft"
                >
                  Contraseña
                </label>
                <div className="group relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text"
                    weight="regular"
                  />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-md border border-line-strong bg-surface py-3 pl-10 pr-11 text-sm text-ink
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
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <EyeSlash className="h-4 w-4" weight="regular" />
                    ) : (
                      <Eye className="h-4 w-4" weight="regular" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  disabled={isSubmitting}
                  className="h-4 w-4 rounded border-line-strong accent-[#3F5E4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                />
                <span>Mantener sesión iniciada</span>
              </label>

              <div className="pt-2">
                <SubmitAction reason={!email.trim() || !password.trim() ? 'Introduce tu correo electrónico y contraseña.' : ''}
                  type="submit"
                  disabled={isSubmitting}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA]
                             transition-colors hover:bg-[#35503F] active:bg-[#2E4739]
                             focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface
                             disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
                >
                  {isSubmitting ? (
                    <>
                      <LoadingSpinner className="text-current" />
                      <span>Verificando credenciales…</span>
                    </>
                  ) : (
                    'Iniciar sesión'
                  )}
                </SubmitAction>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
