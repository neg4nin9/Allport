-- Allport — sesiones de autenticación (Fase 4)
-- El token en claro vive solo en la cookie HttpOnly. D1 guarda su hash
-- SHA-256, la expiración y la revocación. Las sesiones se eliminan en cascada
-- cuando el usuario desaparece.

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

CREATE INDEX idx_auth_sessions_user ON auth_sessions(user_id, expires_at DESC);
CREATE INDEX idx_auth_sessions_expiry ON auth_sessions(expires_at);
