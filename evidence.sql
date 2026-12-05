CREATE TABLE IF NOT EXISTS chainharbor_snapshots(id INTEGER PRIMARY KEY AUTOINCREMENT,mint TEXT NOT NULL,observed_at TEXT NOT NULL,payload TEXT NOT NULL,UNIQUE(mint,observed_at));
CREATE INDEX IF NOT EXISTS chainharbor_snapshots_mint_time ON chainharbor_snapshots(mint,observed_at DESC);
