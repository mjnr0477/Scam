PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS tabs (id TEXT PRIMARY KEY,title TEXT NOT NULL DEFAULT 'Shared tab',currency TEXT NOT NULL DEFAULT 'KES',created_at TEXT NOT NULL,updated_at TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')));
CREATE TABLE IF NOT EXISTS participants (id TEXT PRIMARY KEY,tab_id TEXT NOT NULL REFERENCES tabs(id) ON DELETE CASCADE,display_name TEXT NOT NULL,capability_hash TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL,UNIQUE(tab_id,display_name));
CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY,tab_id TEXT NOT NULL REFERENCES tabs(id) ON DELETE CASCADE,created_by TEXT NOT NULL REFERENCES participants(id),kind TEXT NOT NULL CHECK(kind IN ('iou','repayment')),amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),currency TEXT NOT NULL,note TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','disputed')),confirmed_by TEXT REFERENCES participants(id),created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit_events (id TEXT PRIMARY KEY,tab_id TEXT NOT NULL REFERENCES tabs(id) ON DELETE CASCADE,entry_id TEXT REFERENCES entries(id) ON DELETE SET NULL,actor_id TEXT REFERENCES participants(id),event_type TEXT NOT NULL,details TEXT NOT NULL DEFAULT '{}',created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_participants_tab ON participants(tab_id);
CREATE INDEX IF NOT EXISTS idx_entries_tab_created ON entries(tab_id,created_at);
CREATE INDEX IF NOT EXISTS idx_audit_tab_created ON audit_events(tab_id,created_at);

CREATE TABLE IF NOT EXISTS deletion_requests (tab_id TEXT PRIMARY KEY REFERENCES tabs(id) ON DELETE CASCADE,requested_by TEXT NOT NULL REFERENCES participants(id),created_at TEXT NOT NULL);
