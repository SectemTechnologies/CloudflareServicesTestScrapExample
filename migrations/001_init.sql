-- Jobs table stores URL processing requests
CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued', -- queued | processing | done | failed
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);


CREATE INDEX IF NOT EXISTS idx_jobs_status_created_at ON jobs(status, created_at);
CREATE INDEX IF NOT EXISTS idx_jobs_url ON jobs(url);


-- Results table stores the check outcome
CREATE TABLE IF NOT EXISTS results (
    job_id TEXT PRIMARY KEY,
    url TEXT NOT NULL,
    is_live INTEGER NOT NULL, -- 1 true, 0 false
    http_status INTEGER, -- e.g., 200, 404, etc.
    checked_at TEXT NOT NULL DEFAULT (datetime('now')),
    error TEXT -- nullable error message
);
