import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { bulkReview } from "@/lib/reports";
import { INDICATOR_TYPES } from "@/lib/types";
import type { IndicatorStatus, IndicatorType } from "@/lib/types";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  }
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const status = String(body.status ?? "") as IndicatorStatus;
  const type = String(body.type ?? "all") as IndicatorType | "all";

  if (status !== "approved" && status !== "rejected") {
    return NextResponse.json({ error: "잘못된 상태 값입니다." }, { status: 400 });
  }
  if (type !== "all" && !INDICATOR_TYPES.includes(type as IndicatorType)) {
    return NextResponse.json({ error: "잘못된 지표 유형입니다." }, { status: 400 });
  }

  const changed = bulkReview(Number(id), type, status, user.id);
  return NextResponse.json({ changed });
}
