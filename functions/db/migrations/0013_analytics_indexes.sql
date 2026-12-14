-- Índices para agregaciones de reportes por responsable, paciente y fecha.
CREATE INDEX idx_appointments_therapist_date_status
  ON appointments(therapist_id, start_datetime, status);

CREATE INDEX idx_appointments_patient_date_status
  ON appointments(patient_id, start_datetime, status);

