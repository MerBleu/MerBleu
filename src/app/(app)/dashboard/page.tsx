import Link from "next/link";
import { getDashboardStats, listReports } from "@/lib/reports";
import { INDICATOR_LABELS, INDICATOR_TYPES } from "@/lib/types";
import {
  ReportStatusBadge,
  SeverityBadge,
  TlpBadge,
  TypeBadge,
} from "@/components/badges";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const stats = getDashboardStats();
  const recent = listReports().slice(0, 5);
  const byTypeMap = new Map(stats.byType.map((t) => [t.type, t.count]));
  const maxType = Math.max(1, ...stats.byType.map((t) => t.count));

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">대시보드</h1>
          <p className="mt-1 text-sm text-muted">
            위협 보고서 등록 현황과 추출된 침해지표(IOC)를 한눈에 확인하세요.
          </p>
        </div>
        <Link
          href="/reports/new"
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)]"
        >
          + 보고서 등록
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="등록 보고서" value={stats.reports} accent="text-primary" />
        <StatCard label="추출된 지표" value={stats.indicators} accent="text-violet-300" />
        <StatCard label="승인된 지표" value={stats.approved} accent="text-emerald-300" />
        <StatCard label="검토 대기" value={stats.pending} accent="text-amber-300" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-surface/60 p-5 lg:col-span-1">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            지표 유형별 분포
          </h2>
          <div className="space-y-3">
            {INDICATOR_TYPES.map((type) => {
              const count = byTypeMap.get(type) ?? 0;
              return (
                <div key={type}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-muted">{INDICATOR_LABELS[type]}</span>
                    <span className="font-mono font-semibold">{count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${(count / maxType) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface/60 p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">최근 보고서</h2>
            <Link
              href="/reports"
              className="text-xs font-medium text-primary hover:underline"
            >
              전체 보기 →
            </Link>
          </div>

          {recent.length === 0 ? (
            <EmptyState />
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/reports/${r.id}`}
                    className="flex items-center justify-between gap-3 py-3 transition hover:opacity-80"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{r.title}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                        <span>{formatDateTime(r.created_at)}</span>
                        <span>·</span>
                        <span>지표 {r.indicator_count}개</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <TlpBadge tlp={r.tlp} />
                      <SeverityBadge severity={r.severity} />
                      <ReportStatusBadge status={r.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {stats.indicators > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {INDICATOR_TYPES.map((type) => (
            <span
              key={type}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface/60 px-3 py-1.5 text-xs"
            >
              <TypeBadge type={type} />
              <span className="font-mono">{byTypeMap.get(type) ?? 0}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface/60 p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={`mt-2 text-3xl font-bold tabular-nums ${accent}`}>{value}</p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-10 text-center">
      <p className="text-sm text-muted">아직 등록된 보고서가 없습니다.</p>
      <Link
        href="/reports/new"
        className="mt-3 text-sm font-medium text-primary hover:underline"
      >
        첫 번째 위협 보고서 등록하기 →
      </Link>
    </div>
  );
}
