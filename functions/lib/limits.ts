/**
 * Límites compartidos por la API (Fase 3).
 *
 * Los valores salen del contrato (`docs/api-contract.md`, secciones 1.1, 1.6
 * y 12.1). Las rutas no deben repetir estas cifras: importan las constantes o
 * usan `pagination()` de `validation.ts` con el máximo de su endpoint.
 */

/** Tamaño máximo del cuerpo JSON: 1 MiB. */
export const MAX_JSON_BODY_BYTES = 1_048_576;

/** Longitud máxima del parámetro `search` una vez recortado. */
export const MAX_SEARCH_LENGTH = 100;

/** Límite máximo general de `limit` en listados. Cada endpoint puede bajar. */
export const MAX_LIMIT = 200;

/** Límite por defecto general de `limit` en listados. */
export const DEFAULT_LIMIT = 50;
