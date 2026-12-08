-- Allport — notas de traspaso para transferencias de pacientes

ALTER TABLE patient_transfers ADD COLUMN handover_notes TEXT;

CREATE TABLE patient_audit_log_new (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action     TEXT    NOT NULL CHECK (action IN ('created', 'updated', 'archived', 'restored', 'transfer')),
  field      TEXT,
  old_value  TEXT,
  new_value  TEXT,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (field IS NULL OR length(trim(field)) BETWEEN 1 AND 100)
);

INSERT INTO patient_audit_log_new
  (id, patient_id, user_id, action, field, old_value, new_value, created_at)
SELECT id, patient_id, user_id, action, field, old_value, new_value, created_at
FROM patient_audit_log;

DROP TABLE patient_audit_log;
ALTER TABLE patient_audit_log_new RENAME TO patient_audit_log;

CREATE INDEX idx_patient_audit_log_patient_created
  ON patient_audit_log(patient_id, created_at DESC, id DESC);

CREATE INDEX idx_patient_audit_log_patient_action
  ON patient_audit_log(patient_id, action, created_at DESC, id DESC);

CREATE INDEX idx_patient_audit_log_user
  ON patient_audit_log(user_id, created_at DESC, id DESC);
