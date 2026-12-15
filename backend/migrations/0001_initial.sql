CREATE TABLE invoices (id TEXT PRIMARY KEY,email TEXT NOT NULL,created TEXT NOT NULL,created_ms INTEGER NOT NULL,expires INTEGER NOT NULL,approval_hash TEXT UNIQUE NOT NULL,view_hash TEXT UNIQUE NOT NULL,items_json TEXT NOT NULL,signer TEXT,approved_at TEXT,thread TEXT,message TEXT,issue_state TEXT NOT NULL DEFAULT 'queued',approval_state TEXT NOT NULL DEFAULT 'pending',sheet_issue INTEGER NOT NULL DEFAULT 0,sheet_approval INTEGER NOT NULL DEFAULT 0,sheet_issue_started INTEGER,sheet_approval_started INTEGER,consent_version TEXT NOT NULL DEFAULT 'public-invoice-v1');
CREATE INDEX invoices_created ON invoices(created_ms);
CREATE TABLE ai_requests(id TEXT PRIMARY KEY,at INTEGER NOT NULL,session_hash TEXT NOT NULL);
CREATE INDEX ai_requests_at ON ai_requests(at);
CREATE INDEX ai_requests_session ON ai_requests(session_hash,at);
CREATE TABLE api_requests(id TEXT PRIMARY KEY,at INTEGER NOT NULL,ip_hash TEXT NOT NULL);
CREATE INDEX api_requests_ip ON api_requests(ip_hash,at);
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
