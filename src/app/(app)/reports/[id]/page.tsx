import Link from "next/link";
import { notFound } from "next/navigation";
import { getIndicators, getReportWithAuthor } from "@/lib/reports";
import {
  ReportStatusBadge,
  SeverityBadge,
  TlpBadge,
} from "@/components/badges";
import { formatBytes, formatDate, formatDateTime } from "@/lib/format";
import IndicatorReview from "./indicator-review";
import ReportActions from "./report-actions";

export const dynamic = "force-dynamic";

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const reportId = Number(id);
  if (!Number.isInteger(reportId)) notFound();

  const report = getReportWithAuthor(reportId);
  if (!report) notFound();

  const indicators = getIndicators(reportId);

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/reports"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-foreground"
      >
        ← 보고서 목록
      </Link>

      <div className="rounded-2xl border border-border bg-surface/60 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <TlpBadge tlp={report.tlp} />
              <SeverityBadge severity={report.severity} />
              <ReportStatusBadge status={report.status} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{report.title}</h1>
            {report.description && (
              <p className="mt-3 max-w-2xl whitespace-pre-wrap text-sm leading-relaxed text-muted">
                {report.description}
              </p>
            )}
          </div>
          <ReportActions reportId={report.id} />
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border pt-6 text-sm sm:grid-cols-3 lg:grid-cols-4">
          <Meta label="출처" value={report.source ?? "-"} />
          <Meta label="작성일" value={formatDate(report.report_date)} />
          <Meta label="등록자" value={report.author_name ?? "-"} />
          <Meta label="등록일시" value={formatDateTime(report.created_at)} />
          <Meta label="원본 파일" value={report.original_filename} mono />
          <Meta label="파일 크기" value={formatBytes(report.file_size)} />
          <Meta
            label="추출 텍스트"
            value={`${report.text_length.toLocaleString()} 자`}
          />
          <Meta label="추출 지표" value={`${indicators.length} 개`} />
        </dl>
      </div>

      <div className="mt-6">
        <IndicatorReview reportId={report.id} initial={indicators} />
      </div>
    </div>
  );
}

function Meta({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd
        className={`mt-0.5 truncate ${mono ? "font-mono text-xs" : "text-sm"}`}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}
