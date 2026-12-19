import type { AppointmentStatus, SeriesFrequency } from '../../types/appointment';

const DRAFT_STORAGE_KEY = 'allport_appointment_draft';

export type AppointmentDraftRecurrence = 'none' | SeriesFrequency;
export type AppointmentDraftSeriesEndMode = 'max_occurrences' | 'until_date';

export interface AppointmentDraft {
  patientId: number | '';
  patientSearch: string;
  title: string;
  startDate: string;
  startTime: string;
  durationMinutes: number | '';
  status: AppointmentStatus;
  typeColor: string;
  notes: string;
  recurrence: AppointmentDraftRecurrence;
  endMode: AppointmentDraftSeriesEndMode;
  untilDate: string;
  maxOccurrences: number;
}

const STATUSES: AppointmentStatus[] = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'];
const RECURRENCES: AppointmentDraftRecurrence[] = ['none', 'weekly', 'biweekly', 'monthly'];
const END_MODES: AppointmentDraftSeriesEndMode[] = ['max_occurrences', 'until_date'];

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNumberOrEmpty(value: unknown): value is number | '' {
  return value === '' || isNumber(value);
}

function isAppointmentDraft(value: unknown): value is AppointmentDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Record<string, unknown>;
  return (
    isNumberOrEmpty(draft.patientId) &&
    isString(draft.patientSearch) &&
    isString(draft.title) &&
    isString(draft.startDate) &&
    isString(draft.startTime) &&
    isNumberOrEmpty(draft.durationMinutes) &&
    STATUSES.includes(draft.status as AppointmentStatus) &&
    isString(draft.typeColor) &&
    isString(draft.notes) &&
    RECURRENCES.includes(draft.recurrence as AppointmentDraftRecurrence) &&
    END_MODES.includes(draft.endMode as AppointmentDraftSeriesEndMode) &&
    isString(draft.untilDate) &&
    isNumber(draft.maxOccurrences)
  );
}

export function loadAppointmentDraft(): AppointmentDraft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isAppointmentDraft(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAppointmentDraft(draft: AppointmentDraft): void {
  try {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Almacenamiento no disponible: el borrador no se persistirá.
  }
}

export function clearAppointmentDraft(): void {
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Almacenamiento no disponible: nada que limpiar.
  }
}
