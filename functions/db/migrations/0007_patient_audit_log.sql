-- Allport — bitácora de auditoría de pacientes
--
-- Registra la creación, actualización de campos, archivado y restauración de
-- pacientes en `patients`. `user_id` admite NULL con ON DELETE SET NULL para
-- conservar la trazabilidad histórica aunque la cuenta del usuario sea eliminada,
-- mientras que ON DELETE CASCADE en `patient_id` acompaña la eliminación física.

CREATE TABLE patient_audit_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action     TEXT    NOT NULL CHECK (action IN ('created', 'updated', 'archived', 'restored')),
  field      TEXT,
  old_value  TEXT,
  new_value  TEXT,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (field IS NULL OR length(trim(field)) BETWEEN 1 AND 100)
);

CREATE INDEX idx_patient_audit_log_patient_created
  ON patient_audit_log(patient_id, created_at DESC, id DESC);

CREATE INDEX idx_patient_audit_log_patient_action
  ON patient_audit_log(patient_id, action, created_at DESC, id DESC);

CREATE INDEX idx_patient_audit_log_user
  ON patient_audit_log(user_id, created_at DESC, id DESC);
