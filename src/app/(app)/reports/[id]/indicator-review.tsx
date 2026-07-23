"use client";

import { useMemo, useState } from "react";
import type { Indicator, IndicatorStatus, IndicatorType } from "@/lib/types";
import { INDICATOR_LABELS, INDICATOR_TYPES } from "@/lib/types";
import { IndicatorStatusBadge, TypeBadge } from "@/components/badges";

type Filter = "all" | IndicatorType;

export default function IndicatorReview({
  reportId,
  initial,
}: {
  reportId: number;
  initial: Indicator[];
}) {
  const [indicators, setIndicators] = useState<Indicator[]>(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState<number | "bulk" | null>(null);
  const [copied, setCopied] = useState<number | null>(null);

  const counts = useMemo(() => {
    const c = { total: 0, pending: 0, approved: 0, rejected: 0 };
    for (const i of indicators) {
      c.total++;
      c[i.status]++;
    }
    return c;
  }, [indicators]);

  const typeCounts = useMemo(() => {
    const map = new Map<IndicatorType, number>();
    for (const i of indicators)
      map.set(i.type, (map.get(i.type) ?? 0) + 1);
    return map;
  }, [indicators]);

  const visible = useMemo(
    () =>
      filter === "all"
        ? indicators
        : indicators.filter((i) => i.type === filter),
    [indicators, filter],
  );

  async function setStatus(id: number, status: IndicatorStatus) {
    setBusy(id);
    // optimistic
    const prev = indicators;
    setIndicators((list) =>
      list.map((i) => (i.id === id ? { ...i, status } : i)),
    );
    try {
      const res = await fetch(`/api/indicators/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        setIndicators(prev);
        return;
      }
      const data = await res.json();
      setIndicators((list) =>
        list.map((i) => (i.id === id ? (data.indicator as Indicator) : i)),
      );
    } catch {
      setIndicators(prev);
    } finally {
      setBusy(null);
    }
  }

  async function bulk(status: IndicatorStatus, type: Filter) {
    setBusy("bulk");
    try {
      const res = await fetch(`/api/reports/${reportId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, type }),
      });
      if (res.ok) {
        setIndicators((list) =>
          list.map((i) =>
            (type === "all" || i.type === type) && i.status === "pending"
              ? { ...i, status }
              : i,
          ),
        );
      }
    } finally {
      setBusy(null);
    }
  }

  async function copyValue(id: number, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500);
    } catch {
      /* ignore */
    }
  }

  if (indicators.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-surface/60 p-6">
        <h2 className="text-lg font-semibold">추출된 침해지표 (IOC)</h2>
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
          <p className="text-sm text-muted">
            이 보고서에서 추출된 침해지표가 없습니다.
          </p>
          <p className="mt-1 text-xs text-muted">
            스캔 이미지 기반 PDF이거나 지표가 포함되지 않았을 수 있습니다.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-surface/60 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">추출된 침해지표 (IOC)</h2>
          <p className="mt-1 text-sm text-muted">
            자동 추출된 지표를 검토하고 승인 또는 반려하세요.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => bulk("approved", filter)}
            disabled={busy === "bulk" || counts.pending === 0}
            className="rounded-lg bg-emerald-600/90 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            대기 지표 모두 승인
          </button>
          <button
            onClick={() => bulk("rejected", filter)}
            disabled={busy === "bulk" || counts.pending === 0}
            className="rounded-lg border border-red-500/40 px-3 py-2 text-sm font-semibold text-red-300 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            모두 반려
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label="검토 대기" value={counts.pending} tone="amber" />
        <Stat label="승인" value={counts.approved} tone="emerald" />
        <Stat label="반려" value={counts.rejected} tone="red" />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <FilterChip
          active={filter === "all"}
          onClick={() => setFilter("all")}
          label={`전체 (${counts.total})`}
        />
        {INDICATOR_TYPES.filter((t) => typeCounts.has(t)).map((t) => (
          <FilterChip
            key={t}
            active={filter === t}
            onClick={() => setFilter(t)}
            label={`${INDICATOR_LABELS[t]} (${typeCounts.get(t)})`}
          />
        ))}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">유형</th>
              <th className="px-4 py-2.5 font-semibold">값</th>
              <th className="hidden px-4 py-2.5 font-semibold lg:table-cell">
                문맥
              </th>
              <th className="px-4 py-2.5 font-semibold">상태</th>
              <th className="px-4 py-2.5 text-right font-semibold">검토</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((ind) => (
              <tr key={ind.id} className="align-top hover:bg-surface-2/30">
                <td className="px-4 py-3">
                  <TypeBadge type={ind.type} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <code className="break-all font-mono text-[13px] text-foreground">
                      {ind.value}
                    </code>
                    <button
                      onClick={() => copyValue(ind.id, ind.value)}
                      title="복사"
                      className="shrink-0 rounded p-1 text-muted transition hover:bg-surface-2 hover:text-foreground"
                    >
                      {copied === ind.id ? (
                        <CheckIcon className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <CopyIcon className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </td>
                <td className="hidden max-w-xs px-4 py-3 lg:table-cell">
                  <span className="line-clamp-2 text-xs text-muted">
                    {ind.context || "-"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <IndicatorStatusBadge status={ind.status} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => setStatus(ind.id, "approved")}
                      disabled={busy === ind.id || ind.status === "approved"}
                      className="rounded-md border border-emerald-500/40 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      승인
                    </button>
                    <button
                      onClick={() => setStatus(ind.id, "rejected")}
                      disabled={busy === ind.id || ind.status === "rejected"}
                      className="rounded-md border border-red-500/40 px-2.5 py-1 text-xs font-semibold text-red-300 transition hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      반려
                    </button>
                    {ind.status !== "pending" && (
                      <button
                        onClick={() => setStatus(ind.id, "pending")}
                        disabled={busy === ind.id}
                        title="검토 취소"
                        className="rounded-md border border-border px-2 py-1 text-xs text-muted transition hover:bg-surface-2 hover:text-foreground disabled:opacity-40"
                      >
                        되돌리기
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "amber" | "emerald" | "red";
}) {
  const tones = {
    amber: "text-amber-300",
    emerald: "text-emerald-300",
    red: "text-red-300",
  };
  return (
    <div className="rounded-xl border border-border bg-background/40 px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tones[tone]}`}>
        {value}
      </p>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "bg-primary text-white"
          : "border border-border text-muted hover:bg-surface-2 hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );
}

function CopyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}
function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
