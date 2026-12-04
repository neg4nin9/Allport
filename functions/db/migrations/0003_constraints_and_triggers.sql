-- Allport — restricciones de integridad que no se pueden expresar con CHECK
-- o claves foráneas simples (Fase 2).
--
-- Nota: D1 aplica las claves foráneas por defecto. Estos triggers añaden
-- reglas de negocio estructurales para que datos inválidos no puedan entrar
-- ni siquiera mediante una migración o un script de mantenimiento.

-- El tutor de un asistente debe existir, estar activo y ser terapeuta.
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

-- Un acceso compartido solo puede otorgarse a un terapeuta activo.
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

-- El responsable del paciente no necesita un acceso compartido consigo mismo.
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

-- Mantener updated_at coherente aunque una escritura no lo actualice.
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

CREATE TRIGGER trg_notifications_updated_at
AFTER UPDATE ON notifications
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE notifications SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
