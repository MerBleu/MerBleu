import type {
  IndicatorStatus,
  IndicatorType,
  ReportStatus,
} from "@/lib/types";
import { INDICATOR_LABELS } from "@/lib/types";

export function TlpBadge({ tlp }: { tlp: string }) {
  const map: Record<string, string> = {
    WHITE: "bg-slate-200 text-slate-900",
    GREEN: "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30",
    AMBER: "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30",
    RED: "bg-red-500/20 text-red-300 ring-1 ring-red-500/30",
  };
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${
        map[tlp] ?? map.AMBER
      }`}
    >
      TLP:{tlp}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, { cls: string; label: string }> = {
    low: { cls: "bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/25", label: "낮음" },
    medium: {
      cls: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/25",
      label: "보통",
    },
    high: {
      cls: "bg-orange-500/15 text-orange-300 ring-1 ring-orange-500/25",
      label: "높음",
    },
    critical: {
      cls: "bg-red-500/15 text-red-300 ring-1 ring-red-500/25",
      label: "심각",
    },
  };
  const item = map[severity] ?? map.medium;
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

const TYPE_STYLES: Record<IndicatorType, string> = {
  ip: "bg-blue-500/15 text-blue-300 ring-1 ring-blue-500/25",
  domain: "bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/25",
  url: "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/25",
  hash: "bg-fuchsia-500/15 text-fuchsia-300 ring-1 ring-fuchsia-500/25",
  cve: "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/25",
};

export function TypeBadge({ type }: { type: IndicatorType }) {
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold uppercase ${TYPE_STYLES[type]}`}
    >
      {type}
    </span>
  );
}

export function typeLabel(type: IndicatorType) {
  return INDICATOR_LABELS[type];
}

export function IndicatorStatusBadge({ status }: { status: IndicatorStatus }) {
  const map: Record<IndicatorStatus, { cls: string; label: string }> = {
    pending: {
      cls: "bg-slate-500/15 text-slate-300 ring-1 ring-slate-500/25",
      label: "검토 대기",
    },
    approved: {
      cls: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/25",
      label: "승인됨",
    },
    rejected: {
      cls: "bg-red-500/15 text-red-300 ring-1 ring-red-500/25",
      label: "반려됨",
    },
  };
  const item = map[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const isReviewed = status === "reviewed";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
        isReviewed
          ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/25"
          : "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/25"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isReviewed ? "bg-emerald-400" : "bg-amber-400"
        }`}
      />
      {isReviewed ? "검토 완료" : "검토 대기"}
    </span>
  );
}
