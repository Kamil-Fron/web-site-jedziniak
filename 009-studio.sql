CREATE TABLE IF NOT EXISTS post_drafts (
 id TEXT PRIMARY KEY NOT NULL, message TEXT NOT NULL, ids TEXT NOT NULL, updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS studio_daily (
 day TEXT NOT NULL, event TEXT NOT NULL, category TEXT NOT NULL, project TEXT NOT NULL,
 total INTEGER NOT NULL, PRIMARY KEY(day,event,category,project)
);
