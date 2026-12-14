export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type SeriesFrequency = 'weekly' | 'biweekly' | 'monthly';
export type AppointmentScope = 'single' | 'following' | 'series';

export interface Appointment {
  id: number;
  patient_id: number;
  therapist_id: number;
  title: string;
  start_datetime: string;
  end_datetime: string;
  status: AppointmentStatus;
  type_color: string | null;
  notes: string | null;
  series_id?: number | null;
  occurrence_index?: number | null;
  is_exception?: number;
  created_at: string;
  patient_first_name?: string;
  patient_last_name?: string;
  patient_phone?: string | null;
  patient_email?: string | null;
  therapist_name?: string;
}

export interface CreateAppointmentInput {
  patient_id: number;
  therapist_id?: number;
  title: string;
  start_datetime: string;
  end_datetime: string;
  status?: AppointmentStatus;
  type_color?: string | null;
  notes?: string | null;
}

export interface UpdateAppointmentInput {
  patient_id?: number;
  therapist_id?: number;
  title?: string;
  start_datetime?: string;
  end_datetime?: string;
  status?: AppointmentStatus;
  type_color?: string | null;
  notes?: string | null;
}

export interface CreateSeriesInput {
  patient_id: number;
  therapist_id?: number;
  title: string;
  type_color?: string | null;
  frequency: SeriesFrequency;
  interval_count?: number;
  starts_on: string;
  local_start_time: string;
  duration_minutes: number;
  until_date?: string | null;
  max_occurrences?: number | null;
  status?: AppointmentStatus;
  notes?: string | null;
  skip_conflicts?: boolean;
}

export interface SeriesConflict {
  occurrence_index: number;
  date: string;
  start_datetime: string;
  end_datetime: string;
  conflicting_appointment_id: number;
  conflicting_start: string;
  conflicting_end: string;
}

export interface AppointmentSeries {
  id: number;
  patient_id: number;
  therapist_id: number | null;
  title: string;
  type_color: string;
  frequency: SeriesFrequency;
  interval_count: number;
  by_weekday: string | null;
  local_start_time: string;
  duration_minutes: number;
  timezone: string;
  starts_on: string;
  until_date: string | null;
  max_occurrences: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSeriesResponse {
  series: AppointmentSeries;
  appointments: Appointment[];
  skipped_dates: string[];
}

export interface AppointmentQueryParams {
  startDate?: string;
  endDate?: string;
  patient_id?: number;
  therapist_id?: number;
  status?: AppointmentStatus;
  limit?: number;
  offset?: number;
}

export const APPOINTMENT_STATUS_CONFIG: Record<
  AppointmentStatus,
  {
    label: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    accentClass: string;
    hexColor: string;
  }
> = {
  confirmed: {
    label: 'Confirmada',
    bgClass: 'bg-emerald-50 dark:bg-[#1B2A21] text-emerald-700 dark:text-[#A6D8BC]',
    textClass: 'text-emerald-700 dark:text-[#A6D8BC]',
    borderClass: 'border-emerald-200 dark:border-[#2F5040]',
    accentClass: 'border-l-emerald-500',
    hexColor: '#10B981',
  },
  pending: {
    label: 'Pendiente',
    bgClass: 'bg-amber-50 dark:bg-[#2B2417] text-amber-700 dark:text-[#E5C489]',
    textClass: 'text-amber-700 dark:text-[#E5C489]',
    borderClass: 'border-amber-200 dark:border-[#4C3F25]',
    accentClass: 'border-l-amber-500',
    hexColor: '#F59E0B',
  },
  completed: {
    label: 'Completada',
    bgClass: 'bg-blue-50 dark:bg-[#1B2432] text-blue-700 dark:text-[#A9C6E4]',
    textClass: 'text-blue-700 dark:text-[#A9C6E4]',
    borderClass: 'border-blue-200 dark:border-[#2E4055]',
    accentClass: 'border-l-blue-500',
    hexColor: '#3B82F6',
  },
  cancelled: {
    label: 'Cancelada',
    bgClass: 'bg-rose-50 dark:bg-[#2E1F1D] text-rose-700 dark:text-[#E8A8A0]',
    textClass: 'text-rose-700 dark:text-[#E8A8A0]',
    borderClass: 'border-rose-200 dark:border-[#523130]',
    accentClass: 'border-l-rose-500',
    hexColor: '#EF4444',
  },
  no_show: {
    label: 'No asistió',
    bgClass: 'bg-slate-100 dark:bg-[#24272A] text-slate-700 dark:text-[#C3C8CD]',
    textClass: 'text-slate-700 dark:text-[#C3C8CD]',
    borderClass: 'border-slate-300 dark:border-[#3B4045]',
    accentClass: 'border-l-slate-500',
    hexColor: '#6B7280',
  },
};

export const APPOINTMENT_COLOR_PRESETS = [
  { name: 'Azul Estándar', hex: '#3B82F6' },
  { name: 'Verde Esmeralda', hex: '#10B981' },
  { name: 'Púrpura Amatista', hex: '#8B5CF6' },
  { name: 'Ámbar Cálido', hex: '#F59E0B' },
  { name: 'Rosa Coral', hex: '#EC4899' },
  { name: 'Cian Océano', hex: '#06B6D4' },
  { name: 'Índigo Profundo', hex: '#6366F1' },
];
