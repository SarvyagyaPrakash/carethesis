ALTER TABLE eval_pairs ADD COLUMN question TEXT;

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS eval_results (
  run_id TEXT NOT NULL, pair_id INTEGER NOT NULL, lang TEXT NOT NULL,
  kind TEXT NOT NULL,                 -- paraphrase|trap
  expected TEXT NOT NULL,             -- same|different
  verdict TEXT NOT NULL,              -- same|different|unclear|failed
  order_swapped INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL,
  PRIMARY KEY (run_id, pair_id)
);

CREATE TABLE IF NOT EXISTS entry_groups (   -- benchmark ground truth: which group created a cache entry
  entry_id TEXT PRIMARY KEY, run_id TEXT NOT NULL, grp TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS benchmark_items (
  run_id TEXT NOT NULL, item_id TEXT NOT NULL, role TEXT NOT NULL,   -- seed|probe
  grp TEXT NOT NULL, lang TEXT NOT NULL, is_trap INTEGER NOT NULL DEFAULT 0,
  outcome TEXT NOT NULL,              -- seeded|seed_not_cached|probed|error
  score REAL, matched_entry_id TEXT, matched_grp TEXT, created_entry_id TEXT,
  latency_ms INTEGER, est_saved_tokens INTEGER, ts INTEGER NOT NULL,
  PRIMARY KEY (run_id, item_id)
);
CREATE INDEX IF NOT EXISTS idx_bench_run ON benchmark_items(run_id);
