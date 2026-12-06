-- Allport — cola de limpieza de objetos R2 huérfanos (Fase 9)
--
-- Cuando una subida guarda el binario en R2 pero la inserción de metadatos en
-- D1 falla, la API intenta borrar el objeto. Si ese borrado también falla, la
-- clave se registra aquí para reconciliarla después (contrato 9.11).
--
-- La clave se guarda en D1, nunca en logs. Un trabajo programado o una
-- revisión manual puede reintentar el borrado y eliminar la fila al terminar.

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

CREATE INDEX idx_file_cleanup_queue_created ON file_cleanup_queue(created_at, id);
