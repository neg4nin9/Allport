import { useEffect, useState } from 'react';
import LegalPageLayout, { LegalSection } from './LegalPageLayout';
import { COOKIES_CONSENT_EVENT, COOKIES_CONSENT_KEY, resetCookiesConsent } from '../../components/CookieBanner';
import { usePageMeta } from '../../hooks/usePageMeta';

function readConsent(): string | null {
  try {
    return localStorage.getItem(COOKIES_CONSENT_KEY);
  } catch {
    return null;
  }
}

const CONSENT_LABELS: Record<string, string> = {
  accepted: 'Aceptadas',
  rejected: 'Rechazadas',
};

export default function CookiesPage() {
  usePageMeta(
    'Política de cookies',
    'Qué cookies y almacenamiento local utiliza Allport, con qué finalidad y cómo gestionar tu consentimiento.'
  );
  const [consent, setConsent] = useState<string | null>(null);
  const [previousConsent, setPreviousConsent] = useState<{ value: string | null } | null>(null);

  useEffect(() => {
    let currentConsent: string | null = null;
    let initialized = false;
    let transitionTimeout: number | undefined;

    const handleChange = () => {
      const nextConsent = readConsent();
      if (initialized && currentConsent !== nextConsent) {
        setPreviousConsent({ value: currentConsent });
        window.clearTimeout(transitionTimeout);
        transitionTimeout = window.setTimeout(() => setPreviousConsent(null), 140);
      }
      currentConsent = nextConsent;
      initialized = true;
      setConsent(nextConsent);
    };

    handleChange();
    window.addEventListener(COOKIES_CONSENT_EVENT, handleChange);
    return () => {
      window.removeEventListener(COOKIES_CONSENT_EVENT, handleChange);
      window.clearTimeout(transitionTimeout);
    };
  }, []);

  const consentLabel = (value: string | null) =>
    value ? CONSENT_LABELS[value] ?? value : 'Sin definir';

  return (
    <LegalPageLayout
      title="Política de Cookies"
      intro="Qué cookies utiliza Allport, con qué finalidad y cómo puedes gestionar tu consentimiento."
      updatedAt="Diciembre de 2026"
    >
      <LegalSection title="1. ¿Qué son las cookies?">
        <p>
          Las cookies y tecnologías similares son pequeños archivos o almacenamiento
          local que el navegador guarda para recordar información entre visitas. Allport
          utiliza preferentemente almacenamiento local del navegador para conservar
          ajustes como el tema visual o tu decisión sobre el aviso de cookies.
        </p>
      </LegalSection>

      <LegalSection title="2. Cookies y almacenamiento que utilizamos">
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="bg-surface-raised text-ink-soft">
              <tr>
                <th className="px-3 py-2 font-semibold">Nombre</th>
                <th className="px-3 py-2 font-semibold">Tipo</th>
                <th className="px-3 py-2 font-semibold">Finalidad</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              <tr className="transition-colors hover:bg-surface-hover">
                <td className="px-3 py-2 font-mono text-xs text-ink">allport_cookies_consent</td>
                <td className="px-3 py-2">Técnica · localStorage</td>
                <td className="px-3 py-2">
                  Recordar si has aceptado o rechazado el aviso de cookies.
                </td>
              </tr>
              <tr className="transition-colors hover:bg-surface-hover">
                <td className="px-3 py-2 font-mono text-xs text-ink">allport-theme</td>
                <td className="px-3 py-2">Técnica · localStorage</td>
                <td className="px-3 py-2">
                  Conservar tu preferencia de tema claro u oscuro.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          No utilizamos cookies publicitarias ni de seguimiento de terceros. Las cookies
          técnicas son necesarias para el funcionamiento básico del servicio.
        </p>
      </LegalSection>

      <LegalSection title="3. Tu consentimiento">
        <p>
          En tu primer acceso mostramos un aviso donde puedes aceptar o rechazar el uso
          de cookies. Tu elección se guarda en el navegador y no se vuelve a preguntar
          salvo que la borres o cambies de dispositivo.
        </p>
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface-raised px-4 py-3">
          <span className="text-[13px] text-ink-soft">
            Preferencia actual:{' '}
            <span className="inline-grid align-middle">
              {previousConsent && (
                <strong
                  key={`previous-${previousConsent.value ?? 'unset'}`}
                  aria-hidden="true"
                  className="modal-backdrop-exit col-start-1 row-start-1 font-semibold text-ink"
                >
                  {consentLabel(previousConsent.value)}
                </strong>
              )}
              <strong
                key={consent ?? 'unset'}
                aria-live="polite"
                className={`${previousConsent ? 'fade-enter' : ''} col-start-1 row-start-1 font-semibold text-ink`}
              >
                {consentLabel(consent)}
              </strong>
            </span>
          </span>
          <button
            type="button"
            onClick={resetCookiesConsent}
            className="pressable ml-auto rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:bg-surface-hover active:bg-surface-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
          >
            Cambiar mi preferencia
          </button>
        </div>
        <p className="text-xs text-ink-muted">
          Al cambiar la preferencia se elimina la decisión guardada y el aviso volverá a
          mostrarse en la parte inferior de la pantalla.
        </p>
      </LegalSection>

      <LegalSection title="4. Cómo desactivar las cookies">
        <p>
          Puedes eliminar o bloquear el almacenamiento local desde la configuración de tu
          navegador. Ten en cuenta que algunas funciones de la aplicación, como recordar
          el tema o tu decisión sobre cookies, pueden dejar de funcionar correctamente.
        </p>
      </LegalSection>

      <LegalSection title="5. Actualizaciones">
        <p>
          Podemos actualizar esta política si cambiamos las cookies o el almacenamiento
          que utilizamos. La versión vigente estará siempre disponible en esta página.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
