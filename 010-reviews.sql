CREATE TABLE IF NOT EXISTS review_info (
 review_id INTEGER PRIMARY KEY REFERENCES reviews(id) ON DELETE CASCADE,
 source TEXT NOT NULL, original TEXT NOT NULL, review_day TEXT NOT NULL,
 project_slug TEXT NOT NULL, featured INTEGER NOT NULL
);
CREATE VIEW IF NOT EXISTS review_list AS
 SELECT r.*,i.source,i.original,i.review_day,i.featured,p.slug AS project_slug
 FROM reviews r LEFT JOIN review_info i ON i.review_id=r.id
 LEFT JOIN projects p ON p.slug=i.project_slug AND p.published=1;
