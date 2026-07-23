import { NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs/promises";
import { getCurrentUser } from "@/lib/auth";
import { paths } from "@/lib/db";
import { getReport } from "@/lib/reports";
import { contentTypeForStored } from "@/lib/extract";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  }
  const { id } = await params;
  const report = getReport(Number(id));
  if (!report) {
    return NextResponse.json({ error: "보고서를 찾을 수 없습니다." }, { status: 404 });
  }

  const filePath = path.join(paths.UPLOAD_DIR, report.stored_filename);
  let data: Buffer;
  try {
    data = await fs.readFile(filePath);
  } catch {
    return NextResponse.json({ error: "파일을 찾을 수 없습니다." }, { status: 404 });
  }

  const url = new URL(req.url);
  const disposition = url.searchParams.get("download") ? "attachment" : "inline";
  const encodedName = encodeURIComponent(report.original_filename);
  const contentType = contentTypeForStored(
    report.stored_filename,
    report.mime_type,
  );

  return new NextResponse(new Uint8Array(data), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encodedName}`,
      "Content-Length": String(data.length),
    },
  });
}
