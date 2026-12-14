-- Allport — soporte para series de citas recurrentes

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

CREATE INDEX idx_appointment_series_patient
  ON appointment_series(patient_id);

CREATE INDEX idx_appointment_series_therapist
  ON appointment_series(therapist_id);

CREATE TRIGGER trg_appointment_series_updated_at
AFTER UPDATE ON appointment_series
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE appointment_series SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

ALTER TABLE appointments ADD COLUMN series_id INTEGER REFERENCES appointment_series(id) ON DELETE SET NULL;
ALTER TABLE appointments ADD COLUMN occurrence_index INTEGER;
ALTER TABLE appointments ADD COLUMN is_exception INTEGER NOT NULL DEFAULT 0 CHECK (is_exception IN (0, 1));

CREATE UNIQUE INDEX idx_appointments_series_occ
  ON appointments(series_id, occurrence_index)
  WHERE series_id IS NOT NULL;

CREATE INDEX idx_appointments_series_start
  ON appointments(series_id, start_datetime);
