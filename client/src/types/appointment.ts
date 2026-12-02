export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';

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
    dotClass: string;
    hexColor: string;
  }
> = {
  confirmed: {
    label: 'Confirmada',
    bgClass: 'bg-emerald-50 text-emerald-700',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    dotClass: 'bg-emerald-500',
    hexColor: '#10B981',
  },
  pending: {
    label: 'Pendiente',
    bgClass: 'bg-amber-50 text-amber-700',
    textClass: 'text-amber-700',
    borderClass: 'border-amber-200',
    dotClass: 'bg-amber-500',
    hexColor: '#F59E0B',
  },
  completed: {
    label: 'Completada',
    bgClass: 'bg-blue-50 text-blue-700',
    textClass: 'text-blue-700',
    borderClass: 'border-blue-200',
    dotClass: 'bg-blue-500',
    hexColor: '#3B82F6',
  },
  cancelled: {
    label: 'Cancelada',
    bgClass: 'bg-rose-50 text-rose-700',
    textClass: 'text-rose-700',
    borderClass: 'border-rose-200',
    dotClass: 'bg-rose-500',
    hexColor: '#EF4444',
  },
  no_show: {
    label: 'No asistió',
    bgClass: 'bg-slate-100 text-slate-700',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-300',
    dotClass: 'bg-slate-500',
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
