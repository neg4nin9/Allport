import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie } from 'lucide-react';

/** Clave de localStorage donde se guarda la elección del usuario. */
export const COOKIES_CONSENT_KEY = 'allport_cookies_consent';

/** Evento interno para reabrir el banner (p. ej. desde /cookies). */
export const COOKIES_CONSENT_EVENT = 'allport:cookies-consent-change';

function readConsent(): string | null {
  try {
    return localStorage.getItem(COOKIES_CONSENT_KEY);
  } catch {
    return null;
  }
}

/** Guarda la preferencia y notifica a los componentes suscritos. */
export function setCookiesConsent(value: 'accepted' | 'rejected') {
  try {
    localStorage.setItem(COOKIES_CONSENT_KEY, value);
  } catch {
    // localStorage no disponible: la preferencia no se persistirá.
  }
  window.dispatchEvent(new Event(COOKIES_CONSENT_EVENT));
}

/** Borra la preferencia guardada y vuelve a mostrar el banner. */
export function resetCookiesConsent() {
  try {
    localStorage.removeItem(COOKIES_CONSENT_KEY);
  } catch {
    // localStorage no disponible: el banner se comportará como primer acceso.
  }
  window.dispatchEvent(new Event(COOKIES_CONSENT_EVENT));
}

/**
 * Aviso de cookies: aparece en el primer acceso y no vuelve a mostrarse una vez
 * que el usuario acepta o rechaza. La decisión se guarda en localStorage.
 */
export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(!readConsent());

    const handleChange = () => setVisible(!readConsent());
    window.addEventListener(COOKIES_CONSENT_EVENT, handleChange);
    return () => window.removeEventListener(COOKIES_CONSENT_EVENT, handleChange);
  }, []);

  function choose(value: 'accepted' | 'rejected') {
    setCookiesConsent(value);
  }

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Aviso de cookies"
      className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 sm:px-4 sm:pb-4"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3 rounded-lg border border-line-strong border-t-2 border-t-brand-border bg-surface px-4 py-3.5 shadow-lg sm:flex-row sm:items-center sm:gap-4 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-raised text-brand-text">
            <Cookie className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <p className="text-[13px] leading-relaxed text-ink-soft">
            Usamos cookies técnicas necesarias para el funcionamiento de Allport. Puedes
            aceptar su uso o rechazarlas; consulta el detalle en la{' '}
            <Link
              to="/cookies"
              className="font-medium text-brand-text underline-offset-2 hover:text-brand-deep-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              política de cookies
            </Link>
            .
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:ml-auto">
          <button
            type="button"
            onClick={() => choose('rejected')}
            className="flex-1 rounded-md border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink-soft transition-colors hover:bg-surface-hover active:bg-surface-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:flex-none"
          >
            Rechazar
          </button>
          <button
            type="button"
            onClick={() => choose('accepted')}
            className="flex-1 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2 text-xs font-semibold text-[#FDFCFA] transition-colors hover:bg-[#35503F] active:bg-[#2E4739] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:flex-none"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  );
}
