CREATE TABLE IF NOT EXISTS chainharbor_ai_daily (
 day TEXT PRIMARY KEY,
 used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0 AND used <= 50)
);
