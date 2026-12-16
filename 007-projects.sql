CREATE TABLE IF NOT EXISTS projects (
 id TEXT PRIMARY KEY NOT NULL, slug TEXT UNIQUE NOT NULL, category TEXT NOT NULL,
 title TEXT NOT NULL, details TEXT NOT NULL DEFAULT '{}',
 published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS project_photos (
 filename TEXT PRIMARY KEY NOT NULL REFERENCES photos(filename) ON DELETE CASCADE,
 project TEXT NOT NULL REFERENCES projects(id), position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 59),
 UNIQUE(project,position)
);
CREATE TABLE IF NOT EXISTS photo_archive (
 photo INTEGER PRIMARY KEY REFERENCES photos(id) ON DELETE CASCADE,
 archived_at INTEGER NOT NULL
);
CREATE VIEW IF NOT EXISTS gallery_index AS
 SELECT f.*, a.archived_at, m.position, p.id AS project, p.slug, p.title, p.details, p.published, p.revision
 FROM photos f LEFT JOIN photo_archive a ON a.photo=f.id LEFT JOIN project_photos m ON m.filename=f.filename
 LEFT JOIN projects p ON p.id=m.project;
CREATE VIEW IF NOT EXISTS public_photos AS
 SELECT * FROM gallery_index WHERE archived_at IS NULL AND (project IS NULL OR published=1);
