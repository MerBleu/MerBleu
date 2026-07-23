import Link from "next/link";
import { listReports } from "@/lib/reports";
import {
  ReportStatusBadge,
  SeverityBadge,
  TlpBadge,
} from "@/components/badges";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function ReportsPage() {
  const reports = listReports();

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">위협 보고서</h1>
          <p className="mt-1 text-sm text-muted">
            등록된 위협 보고서 {reports.length}건
          </p>
        </div>
        <Link
          href="/reports/new"
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)]"
        >
          + 보고서 등록
        </Link>
      </div>

      {reports.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-20 text-center">
          <p className="text-sm text-muted">아직 등록된 보고서가 없습니다.</p>
          <Link
            href="/reports/new"
            className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)]"
          >
            첫 번째 위협 보고서 등록하기
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface/60">
          <div className="hidden grid-cols-12 gap-3 border-b border-border px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted md:grid">
            <div className="col-span-5">보고서</div>
            <div className="col-span-2">분류</div>
            <div className="col-span-2">지표(승인/전체)</div>
            <div className="col-span-2">상태</div>
            <div className="col-span-1 text-right">등록일</div>
          </div>
          <ul className="divide-y divide-border">
            {reports.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/reports/${r.id}`}
                  className="grid grid-cols-1 gap-3 px-5 py-4 transition hover:bg-surface-2/50 md:grid-cols-12 md:items-center"
                >
                  <div className="col-span-5 min-w-0">
                    <p className="truncate text-sm font-medium">{r.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {r.source ? `${r.source} · ` : ""}
                      {r.original_filename}
                    </p>
                  </div>
                  <div className="col-span-2 flex items-center gap-2">
                    <TlpBadge tlp={r.tlp} />
                    <SeverityBadge severity={r.severity} />
                  </div>
                  <div className="col-span-2 text-sm">
                    <span className="font-mono font-semibold text-emerald-300">
                      {r.approved_count}
                    </span>
                    <span className="text-muted"> / {r.indicator_count}</span>
                    {r.pending_count > 0 && (
                      <span className="ml-2 text-xs text-amber-300">
                        대기 {r.pending_count}
                      </span>
                    )}
                  </div>
                  <div className="col-span-2">
                    <ReportStatusBadge status={r.status} />
                  </div>
                  <div className="col-span-1 text-xs text-muted md:text-right">
                    {formatDateTime(r.created_at)}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
