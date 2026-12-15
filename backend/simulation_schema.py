SIMULATION_MIGRATION = (
    """CREATE TABLE simulation_runs (
        id TEXT PRIMARY KEY,
        graph_json TEXT NOT NULL,
        manifest_json TEXT NOT NULL,
        output_sha256 TEXT NOT NULL,
        status TEXT NOT NULL CHECK (
            status IN ('queued', 'running', 'paused', 'completed',
                       'cancelled', 'failed')
        ),
        completed_steps INTEGER NOT NULL DEFAULT 0 CHECK (completed_steps >= 0),
        time REAL NOT NULL DEFAULT 0 CHECK (time >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        claim_id TEXT,
        lease_until REAL,
        issue TEXT,
        CHECK ((status = 'running') = (claim_id IS NOT NULL)),
        CHECK ((claim_id IS NULL) = (lease_until IS NULL))
    )""",
    """CREATE TABLE simulation_frames (
        run_id TEXT NOT NULL REFERENCES simulation_runs(id) ON DELETE CASCADE,
        step INTEGER NOT NULL CHECK (step >= 0),
        payload TEXT NOT NULL,
        digest TEXT NOT NULL,
        PRIMARY KEY (run_id, step)
    )""",
    "CREATE INDEX simulation_queue ON simulation_runs (status, created_at, id)",
)
