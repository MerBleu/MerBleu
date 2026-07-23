import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import { getCurrentUser } from "@/lib/auth";
import { paths } from "@/lib/db";
import { detectFileKind, extractReportText } from "@/lib/extract";
import { extractIndicators } from "@/lib/ioc";
import { createReportWithIndicators, listReports } from "@/lib/reports";

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  }
  return NextResponse.json({ reports: listReports() });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim() || null;
  const source = String(form.get("source") ?? "").trim() || null;
  const tlp = String(form.get("tlp") ?? "AMBER").trim() || "AMBER";
  const severity = String(form.get("severity") ?? "medium").trim() || "medium";
  const reportDate = String(form.get("report_date") ?? "").trim() || null;

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "PDF 또는 Markdown 파일을 업로드하세요." },
      { status: 400 },
    );
  }
  if (!title) {
    return NextResponse.json({ error: "제목을 입력하세요." }, { status: 400 });
  }
  const kindMeta = detectFileKind(file.name, file.type);
  if (!kindMeta) {
    return NextResponse.json(
      { error: "PDF 또는 Markdown(.md) 형식의 파일만 등록할 수 있습니다." },
      { status: 400 },
    );
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "파일 크기는 25MB를 초과할 수 없습니다." },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  // Persist the original file.
  const storedFilename = `${randomUUID()}.${kindMeta.extension}`;
  await fs.mkdir(paths.UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(paths.UPLOAD_DIR, storedFilename), buffer);

  // Extract text and auto-detect indicators.
  const text = await extractReportText(buffer, kindMeta.kind);
  const indicators = extractIndicators(text);

  const reportId = createReportWithIndicators(
    {
      title,
      description,
      source,
      tlp,
      severity,
      report_date: reportDate,
      original_filename: file.name,
      stored_filename: storedFilename,
      file_size: file.size,
      mime_type: file.type || kindMeta.mimeType,
      text_length: text.length,
      created_by: user.id,
    },
    indicators,
  );

  return NextResponse.json({
    id: reportId,
    indicator_count: indicators.length,
  });
}
