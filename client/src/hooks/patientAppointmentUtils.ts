import type { Appointment } from '../types/appointment';
import type { PatientAppointment } from '../types/patient';

export function toPatientAppointment(saved: Appointment): PatientAppointment {
  return {
    id: saved.id,
    patient_id: saved.patient_id,
    therapist_id: saved.therapist_id,
    title: saved.title,
    start_datetime: saved.start_datetime,
    end_datetime: saved.end_datetime,
    status: saved.status,
    type_color: saved.type_color,
    notes: saved.notes,
    series_id: saved.series_id ?? null,
    occurrence_index: saved.occurrence_index ?? null,
    is_exception: saved.is_exception ?? 0,
    created_at: saved.created_at,
  };
}
