CREATE TABLE IF NOT EXISTS hit_samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id TEXT NOT NULL,
  asked_question TEXT NOT NULL,
  lang TEXT NOT NULL,
  similarity REAL NOT NULL,
  ts INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  audited_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_hit_status ON hit_samples(status);

ALTER TABLE cache_entries ADD COLUMN wrong_hit_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE benchmark_items ADD COLUMN judge_verdict TEXT;
ALTER TABLE benchmark_items ADD COLUMN split TEXT;
