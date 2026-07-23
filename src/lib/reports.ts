import { getDb } from "./db";
import type {
  Indicator,
  IndicatorStatus,
  IndicatorType,
  Report,
} from "./types";
import type { ExtractedIndicator } from "./ioc";

export interface ReportListItem extends Report {
  author_name: string | null;
  indicator_count: number;
  approved_count: number;
  pending_count: number;
}

export function listReports(): ReportListItem[] {
  return getDb()
    .prepare(
      `SELECT r.*, u.name AS author_name,
        (SELECT COUNT(*) FROM indicators i WHERE i.report_id = r.id) AS indicator_count,
        (SELECT COUNT(*) FROM indicators i WHERE i.report_id = r.id AND i.status = 'approved') AS approved_count,
        (SELECT COUNT(*) FROM indicators i WHERE i.report_id = r.id AND i.status = 'pending') AS pending_count
      FROM reports r
      LEFT JOIN users u ON u.id = r.created_by
      ORDER BY r.created_at DESC, r.id DESC`,
    )
    .all() as ReportListItem[];
}

export function getReport(id: number): Report | null {
  const row = getDb()
    .prepare("SELECT * FROM reports WHERE id = ?")
    .get(id) as Report | undefined;
  return row ?? null;
}

export function getReportWithAuthor(
  id: number,
): (Report & { author_name: string | null }) | null {
  const row = getDb()
    .prepare(
      `SELECT r.*, u.name AS author_name FROM reports r
       LEFT JOIN users u ON u.id = r.created_by WHERE r.id = ?`,
    )
    .get(id) as (Report & { author_name: string | null }) | undefined;
  return row ?? null;
}

export function getIndicators(reportId: number): Indicator[] {
  return getDb()
    .prepare(
      `SELECT * FROM indicators WHERE report_id = ?
       ORDER BY
         CASE type WHEN 'ip' THEN 0 WHEN 'domain' THEN 1 WHEN 'url' THEN 2
              WHEN 'hash' THEN 3 WHEN 'cve' THEN 4 ELSE 5 END,
         value`,
    )
    .all(reportId) as Indicator[];
}

export interface CreateReportInput {
  title: string;
  description?: string | null;
  source?: string | null;
  tlp: string;
  severity: string;
  report_date?: string | null;
  original_filename: string;
  stored_filename: string;
  file_size: number;
  mime_type?: string | null;
  text_length: number;
  created_by: number | null;
}

export function createReportWithIndicators(
  input: CreateReportInput,
  indicators: ExtractedIndicator[],
): number {
  const db = getDb();
  const insertReport = db.prepare(
    `INSERT INTO reports
      (title, description, source, tlp, severity, report_date,
       original_filename, stored_filename, file_size, mime_type, text_length, created_by)
     VALUES (@title, @description, @source, @tlp, @severity, @report_date,
       @original_filename, @stored_filename, @file_size, @mime_type, @text_length, @created_by)`,
  );
  const insertIndicator = db.prepare(
    `INSERT OR IGNORE INTO indicators (report_id, type, value, context)
     VALUES (?, ?, ?, ?)`,
  );

  const tx = db.transaction(() => {
    const info = insertReport.run({
      title: input.title,
      description: input.description ?? null,
      source: input.source ?? null,
      tlp: input.tlp,
      severity: input.severity,
      report_date: input.report_date ?? null,
      original_filename: input.original_filename,
      stored_filename: input.stored_filename,
      file_size: input.file_size,
      mime_type: input.mime_type ?? null,
      text_length: input.text_length,
      created_by: input.created_by,
    });
    const reportId = Number(info.lastInsertRowid);
    for (const ind of indicators) {
      insertIndicator.run(reportId, ind.type, ind.value, ind.context);
    }
    return reportId;
  });

  return tx();
}

export function reviewIndicator(
  indicatorId: number,
  status: IndicatorStatus,
  reviewerId: number,
): Indicator | null {
  const db = getDb();
  db.prepare(
    `UPDATE indicators
       SET status = ?, reviewed_by = ?, reviewed_at = datetime('now')
     WHERE id = ?`,
  ).run(status, reviewerId, indicatorId);
  const row = db
    .prepare("SELECT * FROM indicators WHERE id = ?")
    .get(indicatorId) as Indicator | undefined;
  if (row) refreshReportStatus(row.report_id);
  return row ?? null;
}

export function bulkReview(
  reportId: number,
  type: IndicatorType | "all",
  status: IndicatorStatus,
  reviewerId: number,
): number {
  const db = getDb();
  const stmt =
    type === "all"
      ? db.prepare(
          `UPDATE indicators SET status = ?, reviewed_by = ?, reviewed_at = datetime('now')
           WHERE report_id = ? AND status = 'pending'`,
        )
      : db.prepare(
          `UPDATE indicators SET status = ?, reviewed_by = ?, reviewed_at = datetime('now')
           WHERE report_id = ? AND type = ? AND status = 'pending'`,
        );
  const info =
    type === "all"
      ? stmt.run(status, reviewerId, reportId)
      : stmt.run(status, reviewerId, reportId, type);
  refreshReportStatus(reportId);
  return info.changes;
}

function refreshReportStatus(reportId: number) {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT COUNT(*) AS pending FROM indicators WHERE report_id = ? AND status = 'pending'",
    )
    .get(reportId) as { pending: number };
  const status = row.pending === 0 ? "reviewed" : "pending_review";
  db.prepare("UPDATE reports SET status = ? WHERE id = ?").run(status, reportId);
}

export function deleteReport(id: number): Report | null {
  const db = getDb();
  const report = getReport(id);
  if (!report) return null;
  db.prepare("DELETE FROM reports WHERE id = ?").run(id);
  return report;
}

export interface DashboardStats {
  reports: number;
  indicators: number;
  approved: number;
  pending: number;
  byType: { type: IndicatorType; count: number }[];
}

export function getDashboardStats(): DashboardStats {
  const db = getDb();
  const reports = (
    db.prepare("SELECT COUNT(*) AS c FROM reports").get() as { c: number }
  ).c;
  const indicators = (
    db.prepare("SELECT COUNT(*) AS c FROM indicators").get() as { c: number }
  ).c;
  const approved = (
    db
      .prepare("SELECT COUNT(*) AS c FROM indicators WHERE status = 'approved'")
      .get() as { c: number }
  ).c;
  const pending = (
    db
      .prepare("SELECT COUNT(*) AS c FROM indicators WHERE status = 'pending'")
      .get() as { c: number }
  ).c;
  const byType = db
    .prepare(
      "SELECT type, COUNT(*) AS count FROM indicators GROUP BY type ORDER BY count DESC",
    )
    .all() as { type: IndicatorType; count: number }[];
  return { reports, indicators, approved, pending, byType };
}
