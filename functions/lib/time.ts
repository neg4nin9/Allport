/**
 * Fechas y zona horaria de la clínica (Fase 6).
 *
 * El contrato (`docs/api-contract.md`, sección 1.2) fija la zona horaria con
 * `CLINIC_TIMEZONE` (por defecto `America/Mexico_City`). Los instantes se
 * almacenan en UTC; las fechas sin hora (`YYYY-MM-DD`) se interpretan como el
 * inicio o el final de ese día en la zona de la clínica.
 *
 * No se depende de ninguna librería externa: `Intl.DateTimeFormat` de Workers
 * resuelve el desfase real, incluido el horario de verano.
 */

export const DEFAULT_CLINIC_TIME_ZONE = 'America/Mexico_City';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface TimeZoneEnvironment {
  CLINIC_TIMEZONE?: string;
}

/** Zona horaria válida de la clínica; cae en el valor por defecto si falta. */
export function clinicTimeZone(env: TimeZoneEnvironment): string {
  const configured = env.CLINIC_TIMEZONE?.trim();
  if (!configured) return DEFAULT_CLINIC_TIME_ZONE;

  try {
    // Valida el identificador IANA antes de usarlo.
    new Intl.DateTimeFormat('en-US', { timeZone: configured }).format();
    return configured;
  } catch {
    return DEFAULT_CLINIC_TIME_ZONE;
  }
}

export function isDateOnly(value: string): boolean {
  return DATE_ONLY_PATTERN.test(value);
}

/** Fecha `YYYY-MM-DD` del día actual en la zona de la clínica. */
export function clinicToday(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = part.value;
  }

  return `${values.year}-${values.month}-${values.day}`;
}

/**
 * Desfase en milisegundos de la zona respecto a UTC en un instante dado:
 * hora local = UTC + desfase.
 */
function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const values: Record<string, number> = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }

  const wallClockAsUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour,
    values.minute,
    values.second,
  );

  // Los milisegundos no forman parte de la hora local formateada.
  return wallClockAsUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Convierte una fecha `YYYY-MM-DD` y una hora local `HH:MM` (o `HH:MM:SS`)
 * en la zona horaria indicada a un instante UTC ISO 8601, preservando la
 * hora de reloj local ante transiciones de horario de verano (DST).
 */
export function localDateTimeToIso(
  dateOnly: string,
  localTime: string,
  timeZone: string,
): string {
  const [year, month, day] = dateOnly.split('-').map(Number);
  const [hour, minute, second = 0] = localTime.split(':').map(Number);
  const wallClock = Date.UTC(year, month - 1, day, hour, minute, second);

  const offset = timeZoneOffsetMs(new Date(wallClock), timeZone);
  let instant = wallClock - offset;

  const corrected = timeZoneOffsetMs(new Date(instant), timeZone);
  if (corrected !== offset) {
    const candidate = wallClock - corrected;
    if (timeZoneOffsetMs(new Date(candidate), timeZone) === corrected) {
      instant = candidate;
    }
  }

  return new Date(instant).toISOString();
}

/**
 * Extrae la fecha `YYYY-MM-DD` y hora `HH:MM` de un instante ISO en la zona
 * horaria de la clínica.
 */
export function isoToClinicDateAndTime(
  iso: string,
  timeZone: string,
): { date: string; time: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Instante ISO inválido: ${iso}`);
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date);

  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = part.value;
  }

  const hour = values.hour === '24' ? '00' : values.hour;
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${hour}:${values.minute}`,
  };
}

/**
 * Instante UTC del inicio del día `YYYY-MM-DD` en la zona indicada. Se corrige
 * una vez por si el desfase cambia entre la aproximación y el resultado (paso
 * de horario de verano).
 */
export function clinicDayStartIso(dateOnly: string, timeZone: string): string {
  return localDateTimeToIso(dateOnly, '00:00', timeZone);
}

/** Suma días a una fecha `YYYY-MM-DD` sin salir del calendario. */
export function addDaysToDateOnly(dateOnly: string, days: number): string {
  const [year, month, day] = dateOnly.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/**
 * Suma meses a una fecha `YYYY-MM-DD`, ajustando el día al último día del mes
 * destino cuando el día original no existe en ese mes (p. ej. 31 -> 28/29/30).
 */
export function addMonthsToDateOnly(dateOnly: string, months: number): string {
  const [year, month, day] = dateOnly.split('-').map(Number);
  const totalMonths = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const targetDay = Math.min(day, maxDay);

  const mm = String(targetMonthIndex + 1).padStart(2, '0');
  const dd = String(targetDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

/** Último instante (inclusive) del día en la zona de la clínica. */
export function clinicDayEndIso(dateOnly: string, timeZone: string): string {
  const nextDayStart = clinicDayStartIso(addDaysToDateOnly(dateOnly, 1), timeZone);
  return new Date(Date.parse(nextDayStart) - 1).toISOString();
}

/**
 * Convierte `session_date` a instante UTC. Una fecha sin hora se interpreta
 * como el inicio de ese día en la zona de la clínica; un instante ISO ya
 * normalizado se devuelve tal cual.
 */
export function sessionDateToInstant(value: string, timeZone: string): string {
  return isDateOnly(value) ? clinicDayStartIso(value, timeZone) : value;
}

/**
 * Normaliza el extremo inferior de un rango: una fecha sin hora pasa a ser el
 * inicio de ese día en la clínica; un instante ISO se respeta.
 */
export function startOfRangeIso(value: string, timeZone: string): string {
  return isDateOnly(value) ? clinicDayStartIso(value, timeZone) : value;
}

/**
 * Normaliza el extremo superior de un rango: una fecha sin hora se expande
 * hasta el último milisegundo de ese día en la clínica; un instante ISO se
 * respeta.
 */
export function endOfRangeIso(value: string, timeZone: string): string {
  return isDateOnly(value) ? clinicDayEndIso(value, timeZone) : value;
}
