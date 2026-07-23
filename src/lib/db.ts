import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import bcrypt from "bcryptjs";

const DATA_DIR = path.join(process.cwd(), "data");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const DB_PATH = path.join(DATA_DIR, "merbleu.db");

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Reuse a single connection across hot reloads / module reloads in dev.
const globalForDb = globalThis as unknown as {
  __merbleuDb?: Database.Database;
};

function createDb(): Database.Database {
  ensureDirs();
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'analyst',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      source TEXT,
      tlp TEXT NOT NULL DEFAULT 'AMBER',
      severity TEXT NOT NULL DEFAULT 'medium',
      report_date TEXT,
      original_filename TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      mime_type TEXT,
      text_length INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_review',
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS indicators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      value TEXT NOT NULL,
      context TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(report_id, type, value),
      FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by) REFERENCES users(id)
    );

    CREATE INDEX IF NOT EXISTS idx_indicators_report ON indicators(report_id);
    CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at);
  `);

  seedDefaultUser(db);
  return db;
}

function seedDefaultUser(db: Database.Database) {
  const row = db
    .prepare("SELECT COUNT(*) AS c FROM users")
    .get() as { c: number };
  if (row.c === 0) {
    const hash = bcrypt.hashSync("changeme123", 10);
    db.prepare(
      "INSERT INTO users (username, password_hash, name, role) VALUES (?, ?, ?, ?)",
    ).run("analyst", hash, "Default Analyst", "admin");
  }
}

export function getDb(): Database.Database {
  if (!globalForDb.__merbleuDb) {
    globalForDb.__merbleuDb = createDb();
  }
  return globalForDb.__merbleuDb;
}

export const paths = { DATA_DIR, UPLOAD_DIR, DB_PATH };
