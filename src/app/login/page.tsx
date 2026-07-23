import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LoginForm from "./login-form";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(600px circle at 15% 15%, rgba(59,130,246,0.18), transparent 45%), radial-gradient(600px circle at 85% 85%, rgba(16,185,129,0.12), transparent 45%)",
        }}
      />
      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/30">
            <ShieldIcon className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">MerBleu</h1>
          <p className="mt-1 text-sm text-muted">위협 인텔리전스 관리 플랫폼</p>
        </div>

        <div className="rounded-2xl border border-border bg-surface/80 p-8 shadow-2xl backdrop-blur">
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          기본 계정 · <span className="font-mono text-foreground">analyst</span> /{" "}
          <span className="font-mono text-foreground">changeme123</span>
        </p>
      </div>
    </main>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
