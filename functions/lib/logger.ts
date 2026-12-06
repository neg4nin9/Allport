/**
 * Logger operativo estructurado (Fase 12).
 *
 * Registra por petición: request_id, método, ruta (sin query clínica),
 * estado HTTP, duración en ms, user_id y rol.
 *
 * Nunca registra: cuerpos clínicos, contraseñas, tokens, cookies, nombres de
 * pacientes, claves R2 completas ni query strings (pueden contener búsquedas).
 *
 * En producción los errores 500 no incluyen mensaje ni traza (ya gestionado
 * en `http.ts`). En desarrollo se conserva el detalle.
 */

export interface RequestLogEntry {
  event: 'api_request';
  request_id: string;
  method: string;
  /** Ruta sin query string, p. ej. `/api/patients/42`. */
  path: string;
  status: number;
  duration_ms: number;
  user_id?: number;
  role?: string;
  error_label?: string;
}

export interface LogEnvironment {
  APP_ENV?: string;
}

/**
 * Registra una petición completada. Llamar al final del handler con el estado
 * y la duración ya conocidos.
 */
export function logRequest(entry: RequestLogEntry): void {
  console.log(JSON.stringify(entry));
}

/**
 * Extrae la ruta limpia de una URL (sin query string ni fragmento).
 * Nunca lanza; devuelve `/unknown` ante cualquier URL malformada.
 */
export function pathOf(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return '/unknown';
  }
}
