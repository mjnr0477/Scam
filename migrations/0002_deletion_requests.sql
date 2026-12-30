CREATE TABLE IF NOT EXISTS deletion_requests (tab_id TEXT PRIMARY KEY REFERENCES tabs(id) ON DELETE CASCADE,requested_by TEXT NOT NULL REFERENCES participants(id),created_at TEXT NOT NULL);
