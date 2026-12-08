-- Allport — archivado de pacientes (Fase 1 del roadmap)
--
-- El borrado directo se sustituye por el archivado: la fila y todo su historial
-- clínico se conservan, pero el paciente deja de aparecer en el listado
-- principal. La eliminación física queda reservada a un paso explícito desde la
-- papelera (`DELETE /api/patients/:id?permanent=true`, solo admin).
--
-- `status` es obligatorio y por defecto 'active', de modo que las filas
-- existentes y las creaciones actuales siguen siendo válidas sin cambios.

ALTER TABLE patients
  ADD COLUMN status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'archived'));

CREATE INDEX idx_patients_status ON patients(status, last_name, first_name, id);
