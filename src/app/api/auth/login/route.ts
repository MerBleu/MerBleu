import { NextResponse } from "next/server";
import { authenticate, createSession } from "@/lib/auth";

export async function POST(req: Request) {
  let username = "";
  let password = "";

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = await req.json().catch(() => ({}));
    username = String(body.username ?? "");
    password = String(body.password ?? "");
  } else {
    const form = await req.formData();
    username = String(form.get("username") ?? "");
    password = String(form.get("password") ?? "");
  }

  if (!username || !password) {
    return NextResponse.json(
      { error: "아이디와 비밀번호를 입력하세요." },
      { status: 400 },
    );
  }

  const result = authenticate(username.trim(), password);
  if (!result.ok || !result.user) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }

  await createSession(result.user.id);
  return NextResponse.json({ user: result.user });
}
