CREATE TABLE IF NOT EXISTS usage_events (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 usage_date TEXT NOT NULL,
 usage_type TEXT NOT NULL CHECK (usage_type IN ('chat','image')),
 status TEXT NOT NULL CHECK (status IN ('reserved','charged')),
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS usage_events_user_day_type_idx
 ON usage_events (user_id,usage_date,usage_type,status,created_at);
