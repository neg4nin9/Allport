import { useEffect } from 'react';

const SITE_NAME = 'Allport';
const DEFAULT_IMAGE = '/og-image.png';

/** Asegura una meta tag por `name` o `property` y devuelve el elemento. */
function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Actualiza el título y la descripción del documento, además de las meta
 * tags de Open Graph y Twitter necesarias para compartir la ruta actual.
 *
 * Uso: `usePageMeta('Pacientes', 'Descripción de la página')`.
 */
export function usePageMeta(title: string, description?: string): void {
  useEffect(() => {
    const fullTitle = title ? `${title} · ${SITE_NAME}` : `${SITE_NAME} — Gestión Clínica`;
    document.title = fullTitle;

    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:site_name', SITE_NAME);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:image', DEFAULT_IMAGE);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:image', DEFAULT_IMAGE);

    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
      upsertMeta('name', 'twitter:description', description);
    }
  }, [title, description]);
}

export default usePageMeta;
