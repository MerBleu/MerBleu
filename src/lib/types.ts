export type Role = "analyst" | "admin";

export type IndicatorType = "ip" | "domain" | "url" | "hash" | "cve";

export type IndicatorStatus = "pending" | "approved" | "rejected";

export type ReportStatus = "pending_review" | "reviewed";

export interface User {
  id: number;
  username: string;
  name: string;
  role: Role;
  created_at: string;
}

export interface Report {
  id: number;
  title: string;
  description: string | null;
  source: string | null;
  tlp: string;
  severity: string;
  report_date: string | null;
  original_filename: string;
  stored_filename: string;
  file_size: number;
  mime_type: string | null;
  text_length: number;
  status: ReportStatus;
  created_by: number | null;
  created_at: string;
}

export interface Indicator {
  id: number;
  report_id: number;
  type: IndicatorType;
  value: string;
  context: string | null;
  status: IndicatorStatus;
  reviewed_by: number | null;
  reviewed_at: string | null;
  created_at: string;
}

export const INDICATOR_TYPES: IndicatorType[] = [
  "ip",
  "domain",
  "url",
  "hash",
  "cve",
];

export const INDICATOR_LABELS: Record<IndicatorType, string> = {
  ip: "IP 주소",
  domain: "도메인",
  url: "URL",
  hash: "파일 해시",
  cve: "CVE",
};

export const TLP_OPTIONS = ["WHITE", "GREEN", "AMBER", "RED"] as const;
export const SEVERITY_OPTIONS = ["low", "medium", "high", "critical"] as const;
