-- Allport — índices (Fase 2)
-- Cubren las búsquedas y relaciones documentadas en el contrato de API.
-- Los filtros de texto usan LIKE '%texto%' y no pueden aprovechar un índice
-- B-tree; por eso se indexan las columnas de orden y de igualdad.

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_tutor ON users(tutor_id);
CREATE INDEX idx_users_name ON users(full_name, id);
CREATE INDEX idx_users_created_at ON users(created_at);

CREATE INDEX idx_patients_therapist ON patients(therapist_id);
CREATE INDEX idx_patients_name ON patients(last_name, first_name, id);
CREATE INDEX idx_patients_email ON patients(email);
CREATE INDEX idx_patients_created_at ON patients(created_at);

CREATE INDEX idx_patient_shares_therapist ON patient_shares(therapist_id);
CREATE INDEX idx_patient_shares_granted_by ON patient_shares(granted_by);

CREATE INDEX idx_patient_transfers_patient ON patient_transfers(patient_id, created_at DESC);
CREATE INDEX idx_patient_transfers_actor ON patient_transfers(actor_id, created_at DESC);

CREATE INDEX idx_sessions_patient_date ON sessions(patient_id, session_date DESC, id DESC);
CREATE INDEX idx_sessions_therapist_date ON sessions(therapist_id, session_date DESC, id DESC);
CREATE INDEX idx_sessions_date ON sessions(session_date DESC, id DESC);

CREATE INDEX idx_appointments_patient_start ON appointments(patient_id, start_datetime, id);
CREATE INDEX idx_appointments_therapist_start ON appointments(therapist_id, start_datetime, id);
CREATE INDEX idx_appointments_status_start ON appointments(status, start_datetime, id);
CREATE INDEX idx_appointments_start ON appointments(start_datetime, id);

CREATE INDEX idx_quick_notes_patient_created ON quick_notes(patient_id, created_at DESC, id DESC);
CREATE INDEX idx_quick_notes_category ON quick_notes(category_tag, created_at DESC);
CREATE INDEX idx_quick_notes_created ON quick_notes(created_at DESC, id DESC);

CREATE INDEX idx_patient_files_patient_created ON patient_files(patient_id, created_at DESC, id DESC);
CREATE INDEX idx_patient_files_uploaded_by ON patient_files(uploaded_by_id);
CREATE INDEX idx_patient_files_original_name ON patient_files(original_name);

CREATE INDEX idx_notifications_recipient_inbox
  ON notifications(recipient_id, is_read, remind_at, id DESC);
CREATE INDEX idx_notifications_sender
  ON notifications(sender_id, created_at DESC, id DESC);
CREATE INDEX idx_notifications_remind_at
  ON notifications(remind_at, id);
