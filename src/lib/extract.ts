import { extractPdfText } from "./pdf";

export type ReportFileKind = "pdf" | "markdown";

export interface FileKindMeta {
  kind: ReportFileKind;
  extension: string;
  mimeType: string;
}

const MARKDOWN_MIMES = new Set([
  "text/markdown",
  "text/x-markdown",
  "application/markdown",
]);

/**
 * Detect the supported report file kind from a filename and/or MIME type.
 * Returns null when the file is neither a PDF nor a Markdown document.
 */
export function detectFileKind(
  filename: string,
  mime: string,
): FileKindMeta | null {
  const name = filename.toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return { kind: "pdf", extension: "pdf", mimeType: "application/pdf" };
  }
  if (
    MARKDOWN_MIMES.has(mime) ||
    name.endsWith(".md") ||
    name.endsWith(".markdown")
  ) {
    return {
      kind: "markdown",
      extension: "md",
      mimeType: "text/markdown; charset=utf-8",
    };
  }
  return null;
}

/**
 * Extract plain text from a report file so indicators can be detected.
 * PDF files are parsed with pdfjs; Markdown files are read as UTF-8 text.
 */
export async function extractReportText(
  buffer: Buffer,
  kind: ReportFileKind,
): Promise<string> {
  if (kind === "pdf") {
    const { text } = await extractPdfText(buffer);
    return text;
  }
  return buffer.toString("utf-8");
}

/** Resolve the correct Content-Type for serving a stored report file. */
export function contentTypeForStored(
  storedFilename: string,
  storedMime: string | null,
): string {
  if (storedFilename.toLowerCase().endsWith(".md")) {
    return "text/markdown; charset=utf-8";
  }
  if (storedFilename.toLowerCase().endsWith(".pdf")) {
    return "application/pdf";
  }
  return storedMime || "application/octet-stream";
}
