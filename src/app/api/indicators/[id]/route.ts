import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { reviewIndicator } from "@/lib/reports";
import type { IndicatorStatus } from "@/lib/types";

const VALID: IndicatorStatus[] = ["pending", "approved", "rejected"];

export async function PATCH(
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
  if (!VALID.includes(status)) {
    return NextResponse.json({ error: "잘못된 상태 값입니다." }, { status: 400 });
  }

  const updated = reviewIndicator(Number(id), status, user.id);
  if (!updated) {
    return NextResponse.json(
      { error: "지표를 찾을 수 없습니다." },
      { status: 404 },
    );
  }
  return NextResponse.json({ indicator: updated });
}
