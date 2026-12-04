-- Allport — esquema inicial (Fase 2)
-- D1/SQLite. Las fechas se guardan como texto ISO 8601 UTC con sufijo Z
-- (por ejemplo 2026-12-03T15:30:00.000Z) salvo las fechas sin hora, que usan
-- YYYY-MM-DD. La zona horaria de la clínica se aplica en la capa de servicio.
--
-- Reglas de borrado:
--   users.tutor_id                 -> SET NULL  (el asistente queda sin tutor)
--   patients.therapist_id          -> RESTRICT  (primero hay que transferir)
--   patient_shares.patient_id      -> CASCADE   (acceso compartido del paciente)
--   patient_shares.therapist_id    -> CASCADE   (acceso del terapeuta eliminado)
--   patient_shares.granted_by      -> SET NULL  (se conserva el acceso)
--   patient_transfers.*            -> CASCADE/SET NULL (auditoría del paciente)
--   sessions.patient_id            -> CASCADE   (datos clínicos del paciente)
--   appointments.patient_id        -> CASCADE
--   quick_notes.patient_id         -> CASCADE
--   patient_files.patient_id       -> CASCADE
--   notificaciones                 -> CASCADE   (solo existen para sus usuarios)

PRAGMA foreign_keys = ON;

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
  updated_at              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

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
);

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
  updated_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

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

CREATE TABLE notifications (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  type         TEXT    NOT NULL DEFAULT 'reminder',
  sender_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title        TEXT    NOT NULL,
  message      TEXT,
  remind_at    TEXT    NOT NULL,
  lead_days    INTEGER NOT NULL DEFAULT 3,
  is_read      INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  read_at      TEXT,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  CHECK (length(type) BETWEEN 1 AND 50),
  CHECK (length(trim(title)) BETWEEN 1 AND 200),
  CHECK (message IS NULL OR length(message) <= 2000),
  CHECK (length(remind_at) BETWEEN 10 AND 40),
  CHECK (lead_days BETWEEN 0 AND 365),
  CHECK (
    (is_read = 0 AND read_at IS NULL)
    OR (is_read = 1 AND read_at IS NOT NULL)
  )
);
