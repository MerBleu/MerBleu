"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ReportActions({ reportId }: { reportId: number }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function onDelete() {
    if (!confirming) {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 4000);
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/reports/${reportId}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/reports");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <a
        href={`/api/reports/${reportId}/file`}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-2"
      >
        PDF 보기
      </a>
      <a
        href={`/api/reports/${reportId}/file?download=1`}
        className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-2"
      >
        다운로드
      </a>
      <button
        onClick={onDelete}
        disabled={deleting}
        className={`rounded-lg border px-3 py-2 text-sm font-medium transition disabled:opacity-60 ${
          confirming
            ? "border-red-500/50 bg-red-500/15 text-red-300"
            : "border-border text-muted hover:bg-surface-2 hover:text-red-300"
        }`}
      >
        {deleting ? "삭제 중…" : confirming ? "정말 삭제할까요?" : "삭제"}
      </button>
    </div>
  );
}
