-- Anonymous usage events. No IP addresses or accounts are stored.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  type TEXT NOT NULL,            -- page_view | search | refine | followup | outbound | details_opened | question_answered | questions_skipped | voice_used
  session TEXT,                  -- random per-tab id from the browser
  query TEXT,                    -- what they typed or said (search / refine / followup)
  location TEXT,                 -- city-level label, or "gps ~37.7,-121.8" (1 decimal ≈ 11 km)
  place_id TEXT,                 -- Google place id for outbound / details events
  place_name TEXT,
  action TEXT,                   -- outbound: call | website | directions | doordash | ubereats
  results INTEGER,               -- search: number of places found
  demo INTEGER NOT NULL DEFAULT 0,
  meta TEXT                      -- small JSON blob with extra context
);
CREATE INDEX IF NOT EXISTS idx_events_type_ts ON events (type, ts);
CREATE INDEX IF NOT EXISTS idx_events_session ON events (session);
