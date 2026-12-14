-- Allport — bitácora global append-only de actividad

CREATE TABLE activity_audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT,
  entity_type TEXT NOT NULL CHECK (entity_type IN (
    'auth', 'patient', 'session', 'appointment', 'quick_note',
    'file', 'user', 'share', 'goal'
  )),
  entity_id INTEGER,
  patient_id INTEGER,
  action TEXT NOT NULL CHECK (action IN (
    'login_success', 'login_failed', 'logout', 'created', 'updated',
    'deleted', 'archived', 'restored', 'downloaded', 'exported',
    'shared', 'revoked', 'transferred', 'password_changed'
  )),
  summary TEXT,
  metadata_json TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (summary IS NULL OR length(summary) <= 1000),
  CHECK (metadata_json IS NULL OR length(metadata_json) <= 10000),
  CHECK (user_agent IS NULL OR length(user_agent) <= 255)
);

CREATE INDEX idx_activity_audit_created
  ON activity_audit_log(created_at DESC, id DESC);
CREATE INDEX idx_activity_audit_actor
  ON activity_audit_log(actor_id, created_at DESC, id DESC);
CREATE INDEX idx_activity_audit_entity
  ON activity_audit_log(entity_type, entity_id, created_at DESC);
CREATE INDEX idx_activity_audit_patient
  ON activity_audit_log(patient_id, created_at DESC, id DESC);

CREATE TRIGGER prevent_activity_audit_delete
BEFORE DELETE ON activity_audit_log
BEGIN
  SELECT RAISE(ABORT, 'activity_audit_log is append-only');
END;
