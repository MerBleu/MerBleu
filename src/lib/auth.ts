import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { getDb } from "./db";
import type { User } from "./types";

const COOKIE_NAME = "merbleu_session";
const MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

function getSecret(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ??
    "merbleu-dev-secret-change-me-in-production-0123456789";
  return new TextEncoder().encode(secret);
}

export async function createSession(userId: number): Promise<void> {
  const token = await new SignJWT({ sub: String(userId) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(getSecret());

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret());
    const userId = Number(payload.sub);
    if (!userId) return null;
    const user = getDb()
      .prepare(
        "SELECT id, username, name, role, created_at FROM users WHERE id = ?",
      )
      .get(userId) as User | undefined;
    return user ?? null;
  } catch {
    return null;
  }
}

export interface AuthResult {
  ok: boolean;
  user?: User;
  error?: string;
}

export function authenticate(username: string, password: string): AuthResult {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE username = ?")
    .get(username) as
    | (User & { password_hash: string })
    | undefined;

  if (!row) return { ok: false, error: "아이디 또는 비밀번호가 올바르지 않습니다." };
  if (!bcrypt.compareSync(password, row.password_hash)) {
    return { ok: false, error: "아이디 또는 비밀번호가 올바르지 않습니다." };
  }
  const { password_hash: _drop, ...user } = row;
  void _drop;
  return { ok: true, user: user as User };
}
