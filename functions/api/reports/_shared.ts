import { badRequest, forbidden } from '../../lib/errors';
import type { ClinicalScope } from '../../lib/patients';
import type { AuthUser } from '../../lib/auth';
import type { ApiContext } from '../../lib/http';
import { clinicTimeZone } from '../../lib/time';

export function reportFilters(context: ApiContext<Env>) {
  const url = new URL(context.request.url);
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  if (!from || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !to || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    throw badRequest('from y to son obligatorios y deben tener formato YYYY-MM-DD.');
  }
  const validDate = (value: string) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };
  if (!validDate(from) || !validDate(to)) throw badRequest('from y to deben ser fechas válidas.');
  if (from > to) throw badRequest('from no puede ser posterior a to.');
  const therapistValue = url.searchParams.get('therapistId');
  const therapistId = therapistValue === null ? undefined : Number(therapistValue);
  if (therapistId !== undefined && (!Number.isSafeInteger(therapistId) || therapistId < 1)) {
    throw badRequest('therapistId no es válido.');
  }
  return { from, to, therapistId, timeZone: clinicTimeZone(context.env) };
}

export function enforceTherapistScope(user: AuthUser, therapistId?: number) {
  if (user.role !== 'admin' && therapistId !== undefined) {
    throw forbidden('Solo un administrador puede filtrar por terapeuta.');
  }
}

export function escapeCsv(value: unknown): string {
  let text = String(value ?? '');
  if (/^[\s]*[=+@\-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function csvResponse(_context: ApiContext<Env>, rows: unknown[][], filename: string) {
  const csv = rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  return new Response(`\uFEFF${csv}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

export type { ClinicalScope };
