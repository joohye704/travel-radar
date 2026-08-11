"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { runSourceNow } from "@/app/sources/actions";
import type { OperationalSource, SourceSummary } from "@/lib/sources/types";

const countryNames: Record<string, string> = { JP: "일본", CN: "중국", TW: "대만", TH: "태국" };
const categoryNames: Record<string, string> = {
  weather: "기상",
  disaster: "재난",
  aviation: "항공",
  transport: "교통",
  entry: "입국",
  festival: "축제",
  tourism: "관광",
};

export function SourcesDashboard({ sources, summary, connected }: {
  sources: OperationalSource[];
  summary: SourceSummary;
  connected: boolean;
}) {
  const router = useRouter();
  const [runningId, setRunningId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(source: OperationalSource) {
    setRunningId(source.id);
    setNotice(null);
    startTransition(async () => {
      try {
        const result = await runSourceNow(source.id);
        setNotice({ ok: result.ok, text: `${source.name}: ${result.message}` });
        router.refresh();
      } catch {
        setNotice({ ok: false, text: `${source.name}: 실행 결과를 저장하지 못했습니다.` });
      } finally {
        setRunningId(null);
      }
    });
  }

  return (
    <div className="min-h-screen bg-[#f4f6f8] text-slate-950">
      <header className="bg-[#0b1f33] text-white">
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-6 sm:px-6 sm:pb-0 sm:pt-8 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full border border-cyan-300/30 bg-cyan-300/10" aria-hidden="true"><span className="size-2 rounded-full bg-cyan-300 shadow-[0_0_16px_4px_rgba(103,232,249,0.38)]" /></span>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Travel Radar</h1>
          </div>
          <nav aria-label="주요 메뉴" className="mt-6 grid grid-cols-3 sm:mt-8 sm:flex sm:gap-8">
            <Link href="/" className="border-b-2 border-transparent px-2 pb-3 text-center text-sm font-semibold text-slate-400 transition hover:text-slate-200 sm:px-1 sm:pb-4">실시간</Link>
            <Link href="/#saved" className="border-b-2 border-transparent px-2 pb-3 text-center text-sm font-semibold text-slate-400 transition hover:text-slate-200 sm:px-1 sm:pb-4">저장</Link>
            <Link href="/sources" aria-current="page" className="border-b-2 border-cyan-300 px-2 pb-3 text-center text-sm font-semibold text-white sm:px-1 sm:pb-4">소스 관리</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">Source operations</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">소스 관리</h2>
          <p className="mt-2 text-sm text-slate-500">공식 원출처의 수집 상태와 다음 확인 일정을 관리합니다.</p>
        </div>

        <section aria-label="소스 현황" className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4">
          <SummaryCard label="전체 소스" value={String(summary.total)} />
          <SummaryCard label="정상" value={String(summary.healthy)} tone="text-emerald-700" />
          <SummaryCard label="오류" value={String(summary.error)} tone="text-rose-700" />
          <SummaryCard label="최근 탐지" value={formatTimestamp(summary.recentDetectedAt)} compact />
        </section>

        {!connected ? <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Supabase 환경변수를 설정하면 Source 운영 현황이 표시됩니다.</p> : null}
        {notice ? <p role="status" className={`mt-4 rounded-xl border px-4 py-3 text-sm ${notice.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"}`}>{notice.text}</p> : null}

        <section aria-label="소스 목록" aria-busy={isPending} className="mt-6 grid gap-4 lg:grid-cols-2">
          {sources.map((source) => (
            <article key={source.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_40px_-24px_rgba(15,23,42,0.26)] sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className={`rounded-full px-2.5 py-1 ring-1 ring-inset ${source.status === "healthy" ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20" : "bg-rose-50 text-rose-700 ring-rose-600/20"}`}>{source.status === "healthy" ? "정상" : "오류"}</span>
                    <span className="text-slate-500">{countryNames[source.country] ?? source.country}</span>
                    <span aria-hidden="true" className="text-slate-300">/</span>
                    <span className="text-slate-500">{categoryNames[source.category] ?? source.category}</span>
                    {!source.active ? <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-500">OFF</span> : null}
                  </div>
                  <h3 className="mt-3 truncate text-lg font-semibold tracking-tight text-slate-950">{source.name}</h3>
                  <a href={source.url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-xs text-slate-400 hover:text-indigo-700 hover:underline">{source.url}</a>
                </div>
                <button type="button" onClick={() => run(source)} disabled={runningId === source.id} className="min-h-10 shrink-0 rounded-xl bg-indigo-600 px-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:bg-indigo-300">{runningId === source.id ? "확인 중" : "지금 확인"}</button>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
                <Info label="상태" value={source.status === "healthy" ? "정상" : "오류"} />
                <Info label="마지막 확인" value={formatTimestamp(source.lastCheckedAt)} />
                <Info label="다음 예정" value={source.active ? formatTimestamp(source.nextCheckAt) : "중지됨"} />
                <Info label="확인 주기" value={`${source.checkInterval}분`} />
              </dl>
              {source.lastError ? <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{source.lastError}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-500">
                <span className="rounded-md bg-slate-100 px-2 py-1">{source.collectorType}</span>
                <span className="rounded-md bg-slate-100 px-2 py-1">Priority {source.priority}</span>
                <span className="rounded-md bg-slate-100 px-2 py-1">최근 성공 {formatTimestamp(source.lastSuccessAt)}</span>
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

function SummaryCard({ label, value, tone = "text-slate-950", compact = false }: { label: string; value: string; tone?: string; compact?: boolean }) {
  return <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 sm:rounded-2xl sm:px-5 sm:py-4"><p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p><p className={`mt-1 font-semibold tracking-tight ${compact ? "text-sm sm:text-base" : "text-xl sm:text-2xl"} ${tone}`}>{value}</p></div>;
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-slate-400">{label}</dt><dd className="mt-1 font-medium text-slate-800">{value}</dd></div>;
}

function formatTimestamp(value: string | null) {
  return value ? `${value.slice(0, 10)} ${value.slice(11, 16)} UTC` : "없음";
}
