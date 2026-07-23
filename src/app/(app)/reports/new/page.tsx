"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { SEVERITY_OPTIONS, TLP_OPTIONS } from "@/lib/types";

export default function NewReportPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function pickFile(f: File | null) {
    setError(null);
    if (!f) return;
    const name = f.name.toLowerCase();
    const ok =
      f.type === "application/pdf" ||
      name.endsWith(".pdf") ||
      f.type === "text/markdown" ||
      name.endsWith(".md") ||
      name.endsWith(".markdown");
    if (!ok) {
      setError("PDF 또는 Markdown(.md) 형식의 파일만 등록할 수 있습니다.");
      return;
    }
    setFile(f);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!file) {
      setError("PDF 또는 Markdown 파일을 선택하세요.");
      return;
    }
    const form = new FormData(e.currentTarget);
    form.set("file", file);
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "보고서 등록에 실패했습니다.");
        return;
      }
      router.push(`/reports/${data.id}`);
      router.refresh();
    } catch {
      setError("업로드 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">위협 보고서 등록</h1>
        <p className="mt-1 text-sm text-muted">
          PDF 또는 Markdown(.md) 보고서를 업로드하면 IP·도메인·URL·해시·CVE를
          자동으로 추출합니다.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        <section className="rounded-2xl border border-border bg-surface/60 p-6">
          <h2 className="mb-4 text-sm font-semibold">보고서 파일</h2>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pickFile(e.dataTransfer.files?.[0] ?? null);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragging
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/50 hover:bg-surface-2/40"
            }`}
          >
            <UploadCloud className="mb-3 h-9 w-9 text-muted" />
            {file ? (
              <div>
                <p className="text-sm font-medium text-foreground">{file.name}</p>
                <p className="mt-1 text-xs text-muted">
                  {(file.size / 1024 / 1024).toFixed(2)} MB · 클릭하여 변경
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium">
                  파일을 드래그하거나 클릭하여 선택
                </p>
                <p className="mt-1 text-xs text-muted">
                  PDF 또는 Markdown(.md) · 최대 25MB
                </p>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf,text/markdown,.md,.markdown"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface/60 p-6">
          <h2 className="mb-4 text-sm font-semibold">기본 정보</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="제목" required className="sm:col-span-2">
              <input
                name="title"
                required
                placeholder="예) APT29 스피어피싱 캠페인 분석"
                className={inputCls}
              />
            </Field>

            <Field label="출처 / 작성 기관">
              <input
                name="source"
                placeholder="예) 내부 CTI팀, Mandiant"
                className={inputCls}
              />
            </Field>

            <Field label="보고서 작성일">
              <input
                name="report_date"
                type="date"
                defaultValue={today}
                className={inputCls}
              />
            </Field>

            <Field label="TLP 등급">
              <select name="tlp" defaultValue="AMBER" className={inputCls}>
                {TLP_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    TLP:{t}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="심각도">
              <select name="severity" defaultValue="medium" className={inputCls}>
                {SEVERITY_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {severityLabel(s)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="설명 / 요약" className="sm:col-span-2">
              <textarea
                name="description"
                rows={4}
                placeholder="보고서 요약 및 주요 내용을 입력하세요."
                className={inputCls}
              />
            </Field>
          </div>
        </section>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => router.push("/reports")}
            className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-foreground"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "업로드 및 분석 중…" : "등록하고 지표 추출"}
          </button>
        </div>
      </form>
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30";

function Field({
  label,
  required,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1.5 block text-sm font-medium text-foreground">
        {label}
        {required && <span className="ml-0.5 text-red-400">*</span>}
      </span>
      {children}
    </label>
  );
}

function severityLabel(s: string) {
  return { low: "낮음", medium: "보통", high: "높음", critical: "심각" }[s] ?? s;
}

function UploadCloud({ className }: { className?: string }) {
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
      <path d="M12 13v8" />
      <path d="m8 17 4-4 4 4" />
      <path d="M20 16.5A4.5 4.5 0 0 0 17.5 8h-1.8A7 7 0 1 0 4 14.9" />
    </svg>
  );
}
