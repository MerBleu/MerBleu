import { NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs/promises";
import { getCurrentUser } from "@/lib/auth";
import { paths } from "@/lib/db";
import { deleteReport, getReport } from "@/lib/reports";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  }
  const { id } = await params;
  const reportId = Number(id);
  const report = getReport(reportId);
  if (!report) {
    return NextResponse.json({ error: "보고서를 찾을 수 없습니다." }, { status: 404 });
  }

  deleteReport(reportId);
  await fs
    .unlink(path.join(paths.UPLOAD_DIR, report.stored_filename))
    .catch(() => {});

  return NextResponse.json({ ok: true });
}
