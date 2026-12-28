-- Esquema inicial consolidado de Allport.
-- Las instalaciones existentes conservan su historial de migraciones.

-- Tablas

CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT    NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT    NOT NULL,
  full_name     TEXT    NOT NULL,
  role          TEXT    NOT NULL CHECK (role IN ('admin', 'therapist', 'assistant')),
  tutor_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (length(email) BETWEEN 3 AND 254),
  CHECK (length(trim(full_name)) BETWEEN 2 AND 100),
  -- Solo los asistentes pueden tener tutor; un usuario no puede ser su tutor.
  CHECK (role = 'assistant' OR tutor_id IS NULL),
  CHECK (tutor_id IS NULL OR tutor_id <> id)
);

CREATE TABLE patients (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  therapist_id            INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  first_name              TEXT    NOT NULL,
  last_name               TEXT    NOT NULL,
  dob                     TEXT,
  phone                   TEXT,
  email                   TEXT,
  emergency_contact_name  TEXT,
  emergency_contact_phone TEXT,
  medical_history         TEXT,
  created_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'archived')), session_frequency_weeks INTEGER,

  CHECK (length(trim(first_name)) BETWEEN 1 AND 100),
  CHECK (length(trim(last_name)) BETWEEN 1 AND 100),
  CHECK (dob IS NULL OR (length(dob) = 10 AND dob = date(dob))),
  CHECK (phone IS NULL OR length(phone) <= 40),
  CHECK (email IS NULL OR length(email) <= 254),
  CHECK (emergency_contact_name IS NULL OR length(emergency_contact_name) <= 150),
  CHECK (emergency_contact_phone IS NULL OR length(emergency_contact_phone) <= 40),
  CHECK (medical_history IS NULL OR length(medical_history) <= 10000)
);

CREATE TABLE patient_shares (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id   INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  therapist_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  granted_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  UNIQUE (patient_id, therapist_id)
);

CREATE TABLE patient_transfers (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id        INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  from_therapist_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  to_therapist_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action            TEXT    NOT NULL CHECK (action IN ('share', 'revoke', 'transfer')),
  actor_id          INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at        TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
, handover_notes TEXT);

CREATE TABLE sessions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id    INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  therapist_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  session_date  TEXT    NOT NULL,
  subjective    TEXT,
  objective     TEXT,
  assessment    TEXT,
  plan          TEXT,
  general_notes TEXT,
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (length(session_date) BETWEEN 10 AND 40),
  CHECK (subjective IS NULL OR length(subjective) <= 20000),
  CHECK (objective IS NULL OR length(objective) <= 20000),
  CHECK (assessment IS NULL OR length(assessment) <= 20000),
  CHECK (plan IS NULL OR length(plan) <= 20000),
  CHECK (general_notes IS NULL OR length(general_notes) <= 20000)
);

CREATE TABLE appointments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id     INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  therapist_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title          TEXT    NOT NULL,
  start_datetime TEXT    NOT NULL,
  end_datetime   TEXT    NOT NULL,
  status         TEXT    NOT NULL DEFAULT 'confirmed'
                         CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
  type_color     TEXT    NOT NULL DEFAULT '#3B82F6',
  notes          TEXT,
  created_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), series_id INTEGER REFERENCES appointment_series(id) ON DELETE SET NULL, occurrence_index INTEGER, is_exception INTEGER NOT NULL DEFAULT 0 CHECK (is_exception IN (0, 1)),

  CHECK (length(trim(title)) BETWEEN 1 AND 200),
  CHECK (length(start_datetime) BETWEEN 10 AND 40),
  CHECK (length(end_datetime) BETWEEN 10 AND 40),
  -- Las fechas se normalizan a ISO UTC, por lo que el orden lexicográfico
  -- equivale al orden temporal.
  CHECK (end_datetime > start_datetime),
  CHECK (
    length(type_color) IN (4, 7)
    AND substr(type_color, 1, 1) = '#'
    AND substr(type_color, 2) NOT GLOB '*[^0-9A-Fa-f]*'
  ),
  CHECK (notes IS NULL OR length(notes) <= 5000)
);

CREATE TABLE quick_notes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id    INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  created_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  content       TEXT    NOT NULL,
  category_tag  TEXT    NOT NULL DEFAULT 'general',
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (length(content) BETWEEN 1 AND 10000),
  CHECK (length(category_tag) BETWEEN 1 AND 50)
);

CREATE TABLE patient_files (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id     INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  object_key     TEXT    NOT NULL UNIQUE,
  original_name  TEXT    NOT NULL,
  mime_type      TEXT    NOT NULL,
  size           INTEGER NOT NULL,
  uploaded_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (length(object_key) BETWEEN 1 AND 500),
  CHECK (length(original_name) BETWEEN 1 AND 255),
  CHECK (length(mime_type) BETWEEN 1 AND 200),
  CHECK (size > 0 AND size <= 26214400) -- 25 MiB
);

CREATE TABLE auth_sessions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash   TEXT    NOT NULL UNIQUE,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at   TEXT    NOT NULL,
  last_used_at TEXT,
  revoked_at   TEXT,

  CHECK (length(token_hash) BETWEEN 32 AND 128),
  CHECK (length(expires_at) BETWEEN 20 AND 40),
  CHECK (revoked_at IS NULL OR length(revoked_at) BETWEEN 20 AND 40)
);

CREATE TABLE file_cleanup_queue (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  object_key      TEXT    NOT NULL UNIQUE,
  reason          TEXT    NOT NULL DEFAULT 'orphan',
  attempts        INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_attempt_at TEXT,
  created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (length(object_key) BETWEEN 1 AND 500),
  CHECK (length(reason) BETWEEN 1 AND 100)
);

CREATE TABLE therapeutic_goals (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id    INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  created_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title         TEXT    NOT NULL,
  description   TEXT,
  status        TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'achieved')),
  target_date   TEXT,
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (length(trim(title)) >= 1),
  CHECK (target_date IS NULL OR (length(target_date) = 10 AND target_date = date(target_date)))
);

CREATE TABLE session_templates (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT    NOT NULL,
  subjective  TEXT,
  objective   TEXT,
  assessment  TEXT,
  plan        TEXT,
  notes       TEXT,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE "patient_audit_log" (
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

CREATE TABLE appointment_series (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id       INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  therapist_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title            TEXT    NOT NULL,
  type_color       TEXT    NOT NULL DEFAULT '#3B82F6',
  frequency        TEXT    NOT NULL CHECK (frequency IN ('weekly', 'biweekly', 'monthly')),
  interval_count   INTEGER NOT NULL DEFAULT 1 CHECK (interval_count >= 1),
  by_weekday       TEXT,
  local_start_time TEXT    NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 5 AND 720),
  timezone         TEXT    NOT NULL,
  starts_on        TEXT    NOT NULL,
  until_date       TEXT,
  max_occurrences  INTEGER CHECK (max_occurrences IS NULL OR max_occurrences >= 1),
  notes            TEXT,
  created_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (length(trim(title)) BETWEEN 1 AND 200),
  CHECK (
    length(type_color) IN (4, 7)
    AND substr(type_color, 1, 1) = '#'
    AND substr(type_color, 2) NOT GLOB '*[^0-9A-Fa-f]*'
  ),
  CHECK (notes IS NULL OR length(notes) <= 5000)
);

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

CREATE TABLE user_contacts (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contact_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, contact_id),
  CHECK (user_id <> contact_id)
);

CREATE TABLE "notifications" (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  type         TEXT    NOT NULL DEFAULT 'notification',
  sender_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title        TEXT    NOT NULL,
  message      TEXT,
  scheduled_at    TEXT    NOT NULL,
  lead_days    INTEGER NOT NULL DEFAULT 3,
  is_read      INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  read_at      TEXT,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (length(type) BETWEEN 1 AND 50),
  CHECK (length(trim(title)) BETWEEN 1 AND 200),
  CHECK (message IS NULL OR length(message) <= 2000),
  CHECK (length(scheduled_at) BETWEEN 10 AND 40),
  CHECK (lead_days BETWEEN 0 AND 365),
  CHECK (
    (is_read = 0 AND read_at IS NULL)
    OR (is_read = 1 AND read_at IS NOT NULL)
  )
);

-- Indices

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

CREATE INDEX idx_auth_sessions_user ON auth_sessions(user_id, expires_at DESC);

CREATE INDEX idx_auth_sessions_expiry ON auth_sessions(expires_at);

CREATE INDEX idx_file_cleanup_queue_created ON file_cleanup_queue(created_at, id);

CREATE INDEX idx_patients_status ON patients(status, last_name, first_name, id);

CREATE INDEX idx_therapeutic_goals_patient_status
  ON therapeutic_goals(patient_id, status, created_at DESC, id DESC);

CREATE INDEX idx_therapeutic_goals_patient_created
  ON therapeutic_goals(patient_id, created_at DESC, id DESC);

CREATE INDEX idx_session_templates_user_id ON session_templates(user_id);

CREATE INDEX idx_patient_audit_log_patient_created
  ON patient_audit_log(patient_id, created_at DESC, id DESC);

CREATE INDEX idx_patient_audit_log_patient_action
  ON patient_audit_log(patient_id, action, created_at DESC, id DESC);

CREATE INDEX idx_patient_audit_log_user
  ON patient_audit_log(user_id, created_at DESC, id DESC);

CREATE INDEX idx_appointment_series_patient
  ON appointment_series(patient_id);

CREATE INDEX idx_appointment_series_therapist
  ON appointment_series(therapist_id);

CREATE UNIQUE INDEX idx_appointments_series_occ
  ON appointments(series_id, occurrence_index)
  WHERE series_id IS NOT NULL;

CREATE INDEX idx_appointments_series_start
  ON appointments(series_id, start_datetime);

CREATE INDEX idx_appointments_therapist_date_status
  ON appointments(therapist_id, start_datetime, status);

CREATE INDEX idx_appointments_patient_date_status
  ON appointments(patient_id, start_datetime, status);

CREATE INDEX idx_activity_audit_created
  ON activity_audit_log(created_at DESC, id DESC);

CREATE INDEX idx_activity_audit_actor
  ON activity_audit_log(actor_id, created_at DESC, id DESC);

CREATE INDEX idx_activity_audit_entity
  ON activity_audit_log(entity_type, entity_id, created_at DESC);

CREATE INDEX idx_activity_audit_patient
  ON activity_audit_log(patient_id, created_at DESC, id DESC);

CREATE INDEX idx_user_contacts_contact ON user_contacts(contact_id);

CREATE INDEX idx_notifications_recipient_inbox
  ON notifications(recipient_id, is_read, scheduled_at, id DESC);

CREATE INDEX idx_notifications_sender
  ON notifications(sender_id, created_at DESC, id DESC);

CREATE INDEX idx_notifications_scheduled_at
  ON notifications(scheduled_at, id);

-- Triggers

CREATE TRIGGER trg_users_tutor_role_insert
BEFORE INSERT ON users
WHEN NEW.tutor_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'tutor_id debe referenciar a un terapeuta activo')
  WHERE NOT EXISTS (
    SELECT 1 FROM users
    WHERE id = NEW.tutor_id AND role = 'therapist' AND is_active = 1
  );
END;

CREATE TRIGGER trg_users_tutor_role_update
BEFORE UPDATE OF tutor_id ON users
WHEN NEW.tutor_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'tutor_id debe referenciar a un terapeuta activo')
  WHERE NOT EXISTS (
    SELECT 1 FROM users
    WHERE id = NEW.tutor_id AND role = 'therapist' AND is_active = 1
  );
END;

CREATE TRIGGER trg_patient_shares_therapist_insert
BEFORE INSERT ON patient_shares
WHEN NOT EXISTS (
  SELECT 1 FROM users
  WHERE id = NEW.therapist_id AND role = 'therapist' AND is_active = 1
)
BEGIN
  SELECT RAISE(ABORT, 'therapist_id debe referenciar a un terapeuta activo');
END;

CREATE TRIGGER trg_patient_shares_therapist_update
BEFORE UPDATE OF therapist_id ON patient_shares
WHEN NOT EXISTS (
  SELECT 1 FROM users
  WHERE id = NEW.therapist_id AND role = 'therapist' AND is_active = 1
)
BEGIN
  SELECT RAISE(ABORT, 'therapist_id debe referenciar a un terapeuta activo');
END;

CREATE TRIGGER trg_patient_shares_not_owner_insert
BEFORE INSERT ON patient_shares
WHEN EXISTS (
  SELECT 1 FROM patients
  WHERE id = NEW.patient_id AND therapist_id = NEW.therapist_id
)
BEGIN
  SELECT RAISE(ABORT, 'el terapeuta responsable no puede compartirse el paciente');
END;

CREATE TRIGGER trg_patient_shares_not_owner_update
BEFORE UPDATE OF patient_id, therapist_id ON patient_shares
WHEN EXISTS (
  SELECT 1 FROM patients
  WHERE id = NEW.patient_id AND therapist_id = NEW.therapist_id
)
BEGIN
  SELECT RAISE(ABORT, 'el terapeuta responsable no puede compartirse el paciente');
END;

CREATE TRIGGER trg_users_updated_at
AFTER UPDATE ON users
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE users SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER trg_patients_updated_at
AFTER UPDATE ON patients
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE patients SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER trg_sessions_updated_at
AFTER UPDATE ON sessions
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE sessions SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER trg_appointments_updated_at
AFTER UPDATE ON appointments
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE appointments SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER trg_quick_notes_updated_at
AFTER UPDATE ON quick_notes
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE quick_notes SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER trg_patient_files_updated_at
AFTER UPDATE ON patient_files
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE patient_files SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER trg_therapeutic_goals_updated_at
AFTER UPDATE ON therapeutic_goals
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE therapeutic_goals SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER trg_appointment_series_updated_at
AFTER UPDATE ON appointment_series
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE appointment_series SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER prevent_activity_audit_delete
BEFORE DELETE ON activity_audit_log
BEGIN
  SELECT RAISE(ABORT, 'activity_audit_log is append-only');
END;

CREATE TRIGGER trg_notifications_updated_at
AFTER UPDATE ON notifications
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE notifications SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
