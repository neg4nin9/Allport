-- Allport — objetivos terapéuticos de pacientes
--
-- Registra los objetivos terapéuticos asociados a cada paciente y su estado de
-- progreso. `created_by_id` admite NULL con ON DELETE SET NULL para conservar
-- el objetivo aunque la cuenta del usuario creador sea eliminada, mientras que
-- ON DELETE CASCADE en `patient_id` acompaña la eliminación física.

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

CREATE INDEX idx_therapeutic_goals_patient_status
  ON therapeutic_goals(patient_id, status, created_at DESC, id DESC);

CREATE INDEX idx_therapeutic_goals_patient_created
  ON therapeutic_goals(patient_id, created_at DESC, id DESC);

-- Mantener updated_at coherente aunque una escritura no lo actualice.
CREATE TRIGGER trg_therapeutic_goals_updated_at
AFTER UPDATE ON therapeutic_goals
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE therapeutic_goals SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
