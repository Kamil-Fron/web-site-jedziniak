CREATE TABLE IF NOT EXISTS facebook_posts (
 page_id TEXT NOT NULL, batch_key TEXT NOT NULL, phase TEXT NOT NULL, post_id TEXT, permalink TEXT,
 created_at INTEGER NOT NULL, PRIMARY KEY(page_id,batch_key)
);
