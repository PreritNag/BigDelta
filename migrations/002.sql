CREATE TABLE IF NOT EXISTS reconciliation(id INTEGER PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance BETWEEN 0 AND 500),at INTEGER NOT NULL,cutoff INTEGER NOT NULL,legacy INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS provider_executions(
 id INTEGER PRIMARY KEY,run TEXT NOT NULL,fingerprint TEXT NOT NULL,transport TEXT NOT NULL,
 service TEXT NOT NULL,operation TEXT NOT NULL,request TEXT NOT NULL,started INTEGER NOT NULL,
 reserved INTEGER NOT NULL CHECK(reserved>=0),reported REAL,estimate REAL, status TEXT NOT NULL,
 ms INTEGER,remote TEXT,sources INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS once_billed ON provider_executions(run,fingerprint) WHERE reserved>0;
CREATE INDEX IF NOT EXISTS circuit ON provider_executions(service,started);
CREATE INDEX IF NOT EXISTS run_calls ON provider_executions(run,id);
CREATE TABLE IF NOT EXISTS phases(id INTEGER PRIMARY KEY,run TEXT NOT NULL REFERENCES agent_runs,stage TEXT NOT NULL,at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS by_run ON phases(run,id);
CREATE TABLE IF NOT EXISTS decision_details(proposal TEXT PRIMARY KEY REFERENCES approvals,notes TEXT NOT NULL,rationale TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS revisions(project TEXT NOT NULL REFERENCES projects,field TEXT NOT NULL,revision INTEGER NOT NULL,value TEXT NOT NULL,done INTEGER NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(project,field,revision));
CREATE TRIGGER IF NOT EXISTS track_item AFTER INSERT ON checklist_items BEGIN
 INSERT INTO revisions VALUES(new.project,new.field,new.revision,new.value,new.done,unixepoch()*1000);
END;
CREATE TRIGGER IF NOT EXISTS track_edits AFTER UPDATE ON checklist_items WHEN new.revision>old.revision BEGIN
 INSERT INTO revisions VALUES(new.project,new.field,new.revision,new.value,new.done,unixepoch()*1000);
END;
INSERT OR IGNORE INTO revisions SELECT project,field,revision,value,done,unixepoch()*1000 FROM checklist_items;
CREATE INDEX IF NOT EXISTS docs_project ON documents(project,retrieved);
CREATE INDEX IF NOT EXISTS facts_run ON extracted_facts(run,field);
