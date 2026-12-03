-- Carethesis initial schema. PRIVACY: no table stores user questions asked in Report mode,
-- answers shown to users, audio, or file content. cache_entries holds only general,
-- scrubbed questions with green (fully supported) answers.

CREATE TABLE IF NOT EXISTS cache_entries (
  id TEXT PRIMARY KEY,                 -- uuid; same id as the vector in Vectorize
  lang TEXT NOT NULL,                  -- reply language: en|hi|es|bn|zh|ja
  question TEXT NOT NULL,              -- general question only (PII-scrubbed)
  answer TEXT NOT NULL,                -- answer WITHOUT the doctor line (added at render time)
  sources_json TEXT NOT NULL,          -- JSON array of {id,title,url,excerpt}
  writer_model TEXT NOT NULL,
  judge_model TEXT NOT NULL,
  groundedness TEXT NOT NULL DEFAULT 'full',
  created_at INTEGER NOT NULL,         -- unix seconds
  expires_at INTEGER NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 0,
  last_hit_at INTEGER,
  audit_status TEXT NOT NULL DEFAULT 'unaudited',  -- unaudited|pass|fail
  audit_at INTEGER,
  flagged INTEGER NOT NULL DEFAULT 0   -- 1 = never serve
);
CREATE INDEX IF NOT EXISTS idx_cache_lang ON cache_entries(lang);
CREATE INDEX IF NOT EXISTS idx_cache_expires ON cache_entries(expires_at);
CREATE INDEX IF NOT EXISTS idx_cache_audit ON cache_entries(audit_status);

CREATE TABLE IF NOT EXISTS request_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  lane TEXT NOT NULL,                  -- quick|report
  reply_lang TEXT NOT NULL,
  outcome TEXT NOT NULL,               -- cache_hit|fresh|offtopic|emergency|error
  label TEXT,                          -- green|blue|orange|red
  similarity REAL,
  latency_ms INTEGER,
  writer_model TEXT,
  judge_model TEXT,
  judge_status TEXT,                   -- ok|skipped|failed
  used_user_key INTEGER NOT NULL DEFAULT 0,
  fallback_used INTEGER NOT NULL DEFAULT 0,
  est_saved_tokens INTEGER,
  run_id TEXT                          -- set only for benchmark runs
);
CREATE INDEX IF NOT EXISTS idx_log_ts ON request_log(ts);
CREATE INDEX IF NOT EXISTS idx_log_run ON request_log(run_id);

CREATE TABLE IF NOT EXISTS audit_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cache_entry_id TEXT NOT NULL,
  ts INTEGER NOT NULL,
  verdict TEXT NOT NULL,               -- same|different|unclear
  order_swapped INTEGER NOT NULL DEFAULT 0,
  judge_model TEXT NOT NULL,
  fresh_answer_hash TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_entry ON audit_results(cache_entry_id);

CREATE TABLE IF NOT EXISTS eval_pairs (  -- the "test the tester" set
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lang TEXT NOT NULL,
  text_a TEXT NOT NULL,
  text_b TEXT NOT NULL,
  expected TEXT NOT NULL,              -- same|different
  kind TEXT NOT NULL,                  -- paraphrase|trap
  notes TEXT
);

CREATE TABLE IF NOT EXISTS eval_runs (
  id TEXT PRIMARY KEY,
  ts INTEGER NOT NULL,
  judge_model TEXT NOT NULL,
  lang TEXT,
  pair_count INTEGER NOT NULL,
  catch_rate REAL,                     -- traps flagged / traps
  false_alarm_rate REAL,               -- paraphrases wrongly flagged / paraphrases
  agreement REAL,
  kappa REAL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS human_labels (  -- my own grading of real cache hits
  cache_entry_id TEXT PRIMARY KEY,
  label TEXT NOT NULL,                 -- ok|bad
  ts INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS benchmark_runs (
  id TEXT PRIMARY KEY,
  ts INTEGER NOT NULL,
  kind TEXT NOT NULL,                  -- threshold_sweep|hundred_questions
  threshold REAL,
  total INTEGER NOT NULL,
  hits INTEGER NOT NULL,
  wrong_hits INTEGER NOT NULL,
  avg_cache_ms REAL,
  avg_fresh_ms REAL,
  est_saved_tokens INTEGER,
  details_json TEXT
);

CREATE TABLE IF NOT EXISTS usage_daily (  -- fair-use counter; visitor_hash = SHA-256(IP + daily salt), never the raw IP
  day TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  questions INTEGER NOT NULL DEFAULT 0,
  voice_seconds INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, visitor_hash)
);

CREATE TABLE IF NOT EXISTS diag_ping (  -- used only by the setup smoke test
  id TEXT PRIMARY KEY,
  ts INTEGER NOT NULL
);
