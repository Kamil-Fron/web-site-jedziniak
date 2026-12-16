
CREATE TABLE IF NOT EXISTS lead_v2(id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, town TEXT NOT NULL, category TEXT NOT NULL, message TEXT NOT NULL, notify_status TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lead_file_v2(id TEXT NOT NULL, lead_id TEXT NOT NULL, sort_order INTEGER NOT NULL, mime TEXT NOT NULL, data BLOB NOT NULL, PRIMARY KEY(id,lead_id));
CREATE INDEX IF NOT EXISTS lead_file_lead_v2 ON lead_file_v2(lead_id);
