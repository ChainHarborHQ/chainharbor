CREATE TABLE IF NOT EXISTS chainharbor_usage_daily (
 day TEXT NOT NULL,
 event TEXT NOT NULL,
 count INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(day,event)
);
CREATE TABLE IF NOT EXISTS chainharbor_usage_visitors (
 day TEXT NOT NULL,
 visitor_hash TEXT NOT NULL,
 PRIMARY KEY(day,visitor_hash)
);
