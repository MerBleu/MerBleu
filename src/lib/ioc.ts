import type { IndicatorType } from "./types";

export interface ExtractedIndicator {
  type: IndicatorType;
  value: string;
  context: string;
}

// Common "defang" refang: hxxp -> http, [.] -> ., (dot) -> ., [at]/(at) -> @
export function refang(input: string): string {
  return input
    .replace(/\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\)|\s+dot\s+/gi, ".")
    .replace(/\[:\]|\(:\)/g, ":")
    .replace(/\[@\]|\(@\)|\[at\]|\(at\)/gi, "@")
    .replace(/h[x*]{1,3}ps?:\/\//gi, (m) =>
      m.replace(/:\/\/$/, "").toLowerCase().endsWith("s")
        ? "https://"
        : "http://",
    )
    .replace(/hxxp/gi, "http");
}

// --- Regular expressions --------------------------------------------------

const IPV4_RE =
  /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g;

const IPV6_RE =
  /\b(?:[A-F0-9]{1,4}:){2,7}[A-F0-9]{1,4}\b|\b(?:[A-F0-9]{1,4}:){1,7}:\b/gi;

// Matches http/https/ftp URLs (also stops at markdown backticks / emphasis)
const URL_RE = /\b(?:https?|ftp):\/\/[^\s<>"'`)\]]+/gi;

// Domain / hostname. Requires a known-ish TLD (2+ alpha chars).
const DOMAIN_RE =
  /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}\b/gi;

// MD5 (32), SHA1 (40), SHA256 (64), SHA512 (128)
const HASH_RE = /\b[a-f0-9]{128}\b|\b[a-f0-9]{64}\b|\b[a-f0-9]{40}\b|\b[a-f0-9]{32}\b/gi;

const CVE_RE = /\bCVE-\d{4}-\d{4,7}\b/gi;

// Domains that are almost never useful as IOCs on their own.
const DOMAIN_STOPLIST = new Set([
  "example.com",
  "example.org",
  "example.net",
  "domain.com",
  "google.com",
  "microsoft.com",
  "w3.org",
  "schema.org",
  "adobe.com",
  "gmail.com",
]);

// File-extension-looking tokens we must not treat as domains (e.g. report.pdf).
// Note: ambiguous strings that are also valid TLDs (zip, mov, sh, io) are
// deliberately kept OUT so real domains using them are not dropped.
const FILE_EXT_TLDS = new Set([
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "bmp",
  "svg",
  "ico",
  "tiff",
  "txt",
  "csv",
  "rar",
  "exe",
  "dll",
  "bin",
  "dat",
  "sys",
  "bat",
  "cmd",
  "ps1",
  "vbs",
  "scr",
  "lnk",
  "jar",
  "apk",
  "msi",
  "iso",
  "img",
  "tmp",
  "log",
  "bak",
  "cfg",
  "ini",
  "conf",
  "gz",
  "tar",
  "cab",
  "dmp",
  "js",
  "css",
  "html",
  "htm",
  "php",
  "py",
  "json",
  "xml",
  "yml",
  "yaml",
  "md",
]);

function isPrivateOrTrivialIp(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // private
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local
  if (a === 172 && b >= 16 && b <= 31) return true; // private
  if (a === 192 && b === 168) return true; // private
  if (a === 255) return true; // broadcast-ish
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function snippet(text: string, index: number, length: number): string {
  const start = Math.max(0, index - 40);
  const end = Math.min(text.length, index + length + 40);
  return text
    .slice(start, end)
    .replace(/\s+/g, " ")
    .trim();
}

type Collector = Map<string, ExtractedIndicator>;

function add(
  collector: Collector,
  type: IndicatorType,
  rawValue: string,
  context: string,
) {
  const value = rawValue.trim();
  if (!value) return;
  const key = `${type}::${value.toLowerCase()}`;
  if (!collector.has(key)) {
    collector.set(key, { type, value, context });
  }
}

/**
 * Extract indicators of compromise from raw report text.
 * Values are automatically "refanged" (e.g. hxxp[://] -> http://).
 */
export function extractIndicators(rawText: string): ExtractedIndicator[] {
  const text = refang(rawText ?? "");
  const collector: Collector = new Map();

  // URLs first so we can capture their host as a domain too.
  for (const m of text.matchAll(URL_RE)) {
    const url = m[0].replace(/[.,;:'"`)\]]+$/, "");
    add(collector, "url", url, snippet(text, m.index ?? 0, url.length));
    try {
      const host = new URL(url).hostname;
      if (host && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
        if (!DOMAIN_STOPLIST.has(host.toLowerCase())) {
          add(collector, "domain", host, snippet(text, m.index ?? 0, url.length));
        }
      }
    } catch {
      /* ignore malformed */
    }
  }

  for (const m of text.matchAll(IPV4_RE)) {
    const ip = m[0];
    if (!isPrivateOrTrivialIp(ip)) {
      add(collector, "ip", ip, snippet(text, m.index ?? 0, ip.length));
    }
  }

  for (const m of text.matchAll(IPV6_RE)) {
    const ip = m[0];
    if (ip.includes(":") && ip.length >= 5) {
      add(collector, "ip", ip, snippet(text, m.index ?? 0, ip.length));
    }
  }

  for (const m of text.matchAll(HASH_RE)) {
    const h = m[0].toLowerCase();
    add(collector, "hash", h, snippet(text, m.index ?? 0, h.length));
  }

  for (const m of text.matchAll(CVE_RE)) {
    const cve = m[0].toUpperCase();
    add(collector, "cve", cve, snippet(text, m.index ?? 0, cve.length));
  }

  for (const m of text.matchAll(DOMAIN_RE)) {
    const domain = m[0].toLowerCase().replace(/\.$/, "");
    const tld = domain.split(".").pop() ?? "";
    if (FILE_EXT_TLDS.has(tld)) continue;
    if (DOMAIN_STOPLIST.has(domain)) continue;
    // Skip pure IPs captured accidentally
    if (/^\d+\.\d+\.\d+\.\d+$/.test(domain)) continue;
    add(collector, "domain", domain, snippet(text, m.index ?? 0, domain.length));
  }

  return Array.from(collector.values());
}
