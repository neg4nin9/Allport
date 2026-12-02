-- Esquema de Base de Datos SQLite para Allport
-- Asegurar soporte de claves foráneas
PRAGMA foreign_keys = ON;

-- Tabla: users
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin', 'therapist', 'assistant')) DEFAULT 'therapist',
  tutor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_tutor_id ON users(tutor_id);

-- Tabla: patients
CREATE TABLE IF NOT EXISTS patients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  therapist_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  dob TEXT,
  phone TEXT,
  email TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  medical_history TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(last_name, first_name);
CREATE INDEX IF NOT EXISTS idx_patients_therapist_id ON patients(therapist_id);

-- Trigger: auto-actualizar updated_at en patients
CREATE TRIGGER IF NOT EXISTS trg_patients_updated_at
AFTER UPDATE ON patients
FOR EACH ROW
BEGIN
  UPDATE patients SET updated_at = datetime('now') WHERE id = OLD.id;
END;

-- Tabla: sessions (Historias clínicas / Notas SOAP)
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  therapist_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  session_date TEXT NOT NULL DEFAULT (datetime('now')),
  subjective TEXT,
  objective TEXT,
  assessment TEXT,
  plan TEXT,
  general_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_patient_id ON sessions(patient_id);
CREATE INDEX IF NOT EXISTS idx_sessions_therapist_id ON sessions(therapist_id);
CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions(session_date);

-- Tabla: appointments (Agenda y Eventos)
CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  therapist_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  start_datetime TEXT NOT NULL,
  end_datetime TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')) DEFAULT 'confirmed',
  type_color TEXT DEFAULT '#3B82F6',
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_therapist_id ON appointments(therapist_id);
CREATE INDEX IF NOT EXISTS idx_appointments_range ON appointments(start_datetime, end_datetime);

-- Tabla: quick_notes (Bloc de notas clínico rápido)
CREATE TABLE IF NOT EXISTS quick_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  category_tag TEXT DEFAULT 'general',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_quick_notes_patient_id ON quick_notes(patient_id);

-- Tabla: patient_files (Documentos y adjuntos de pacientes)
CREATE TABLE IF NOT EXISTS patient_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  filename TEXT,
  original_name TEXT,
  mime_type TEXT,
  size INTEGER DEFAULT 0,
  path TEXT,
  file_name TEXT,
  file_path TEXT,
  file_type TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_patient_files_patient_id ON patient_files(patient_id);

-- Tabla: patient_shares (Pacientes compartidos con otros terapeutas)
CREATE TABLE IF NOT EXISTS patient_shares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  therapist_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  granted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(patient_id, therapist_id)
);

CREATE INDEX IF NOT EXISTS idx_patient_shares_patient_id ON patient_shares(patient_id);
CREATE INDEX IF NOT EXISTS idx_patient_shares_therapist_id ON patient_shares(therapist_id);

-- Tabla: patient_transfers (Auditoría de transferencias y comparticiones de pacientes)
CREATE TABLE IF NOT EXISTS patient_transfers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  from_therapist_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  to_therapist_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK(action IN ('transfer', 'share')),
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_patient_transfers_patient_id ON patient_transfers(patient_id);
CREATE INDEX IF NOT EXISTS idx_patient_transfers_to_therapist_id ON patient_transfers(to_therapist_id);
CREATE INDEX IF NOT EXISTS idx_patient_transfers_from_therapist_id ON patient_transfers(from_therapist_id);

-- Tabla: notifications (Notificaciones y recordatorios del equipo)
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL DEFAULT 'reminder',
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT,
  remind_at TEXT NOT NULL,
  lead_days INTEGER NOT NULL DEFAULT 3,
  is_read INTEGER NOT NULL DEFAULT 0,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_id ON notifications(recipient_id);
CREATE INDEX IF NOT EXISTS idx_notifications_sender_id ON notifications(sender_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_remind_at ON notifications(remind_at);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
