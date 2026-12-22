-- Recreate notifications without retaining existing rows.
DROP TABLE IF EXISTS notifications;

CREATE TABLE notifications (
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

CREATE INDEX idx_notifications_recipient_inbox
  ON notifications(recipient_id, is_read, scheduled_at, id DESC);
CREATE INDEX idx_notifications_sender
  ON notifications(sender_id, created_at DESC, id DESC);
CREATE INDEX idx_notifications_scheduled_at
  ON notifications(scheduled_at, id);

CREATE TRIGGER trg_notifications_updated_at
AFTER UPDATE ON notifications
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE notifications SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
