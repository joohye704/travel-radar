"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { updateTopicState, type TopicStateAction } from "@/app/actions";
import { formatKoreanDateText } from "@/lib/feed/details";
import { feedCounts, filterTopics } from "@/lib/feed/filters";
import type { FeedTopic } from "@/lib/feed/types";

type View = "live" | "saved";

const countries = [
  { value: "ALL", label: "전체" },
  { value: "JP", label: "일본" },
  { value: "CN", label: "중국" },
  { value: "TW", label: "대만" },
  { value: "TH", label: "태국" },
] as const;

const categories = [
  { value: "ALL", label: "전체" },
  { value: "URGENT", label: "긴급" },
  { value: "weather", label: "기상" },
  { value: "disaster", label: "재난" },
  { value: "aviation", label: "항공" },
  { value: "transport", label: "교통" },
  { value: "entry", label: "입국" },
  { value: "festival", label: "축제" },
] as const;

const countryNames = Object.fromEntries(countries.map((entry) => [entry.value, entry.label]));
const categoryNames = Object.fromEntries(categories.map((entry) => [entry.value, entry.label]));
const statusStyles = {
  URGENT: "bg-rose-50 text-rose-700 ring-rose-600/20",
  NEW: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  UPDATE: "bg-sky-50 text-sky-700 ring-sky-600/20",
};

const detailLabels: Record<string, string> = {
  description: "설명",
  location: "위치", route: "경로", affectedAreas: "영향지역", timing: "시점",
  region: "지역", magnitude: "규모", intensity: "진도", time: "시각",
  latestOccurrence: "최근 발생", occurrenceCount: "기간 내 건수", maxMagnitude: "최대 규모", maxIntensity: "최대 진도",
  operator: "공항·항공사", status: "상태", target: "대상", period: "기간",
  line: "노선", section: "구간", cause: "원인",
  change: "변경", effectiveDate: "시행일", conditions: "조건",
  type: "유형", warning: "경보", impact: "영향",
};

export function LiveFeed({ initialTopics, connected }: { initialTopics: FeedTopic[]; connected: boolean }) {
  const [topics, setTopics] = useState(initialTopics);
  const [view, setView] = useState<View>("live");
  const [country, setCountry] = useState("ALL");
  const [category, setCategory] = useState("ALL");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const visibleTopics = useMemo(() => filterTopics(topics, {
    country,
    category,
    unreadOnly,
    savedOnly: view === "saved",
  }), [topics, country, category, unreadOnly, view]);
  const counts = useMemo(() => feedCounts(topics), [topics]);

  function toggleExpanded(topicId: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  }

  function mutateTopic(topicId: string, action: TopicStateAction, value: boolean) {
    const field = { read: "isRead", saved: "isSaved", ignored: "isIgnored" } as const;
    const previous = topics;
    setError(null);
    setTopics((current) => current.map((topic) => topic.id === topicId ? { ...topic, [field[action]]: value } : topic));
    startTransition(async () => {
      try {
        await updateTopicState(topicId, action, value);
      } catch {
        setTopics(previous);
        setError("상태를 저장하지 못했습니다. Supabase 연결을 확인해 주세요.");
      }
    });
  }

  return (
    <div className="min-h-screen bg-[#f4f6f8] text-slate-950">
      <header className="bg-[#0b1f33] text-white">
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-6 sm:px-6 sm:pb-0 sm:pt-8 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full border border-cyan-300/30 bg-cyan-300/10" aria-hidden="true">
              <span className="size-2 rounded-full bg-cyan-300 shadow-[0_0_16px_4px_rgba(103,232,249,0.38)]" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Travel Radar</h1>
              <p className="mt-1 text-sm text-slate-300">여행 뉴스를 탐지하는 레이더</p>
            </div>
          </div>
          <nav aria-label="주요 메뉴" className="mt-6 grid grid-cols-3 sm:mt-8 sm:flex sm:gap-8">
            <button type="button" onClick={() => setView("live")} aria-current={view === "live" ? "page" : undefined} className={navClass(view === "live")}>실시간</button>
            <button type="button" onClick={() => setView("saved")} aria-current={view === "saved" ? "page" : undefined} className={navClass(view === "saved")}>저장</button>
            <Link href="/sources" className={navClass(false)}>소스 관리</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <section aria-label="탐지 현황" className="grid grid-cols-3 gap-2 sm:gap-4">
          {[["안 읽은 소식", counts.unread], ["긴급", counts.urgent], ["오늘 업데이트", counts.updatedToday]].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-white px-3 py-3 sm:rounded-2xl sm:px-5 sm:py-4">
              <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">{label}</p>
              <p className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{value}</p>
            </div>
          ))}
        </section>

        <section aria-labelledby="filters-title" className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 sm:mt-6 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">{view === "saved" ? "Saved" : "Live feed"}</p>
              <h2 id="filters-title" className="mt-1 text-lg font-semibold tracking-tight">{view === "saved" ? "저장한 Topic" : "실시간 Topic"}</h2>
            </div>
            <button type="button" role="switch" aria-checked={unreadOnly} onClick={() => setUnreadOnly((current) => !current)} className="flex min-h-11 items-center gap-2 rounded-full bg-slate-100 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-200">
              <span className={`relative h-5 w-9 rounded-full transition ${unreadOnly ? "bg-indigo-600" : "bg-slate-300"}`} aria-hidden="true">
                <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition ${unreadOnly ? "left-[18px]" : "left-0.5"}`} />
              </span>
              안 읽음만
            </button>
          </div>
          <div className="mt-5 space-y-4">
            <FilterGroup label="국가" options={countries} selected={country} onSelect={setCountry} />
            <FilterGroup label="카테고리" options={categories} selected={category} onSelect={setCategory} />
          </div>
        </section>

        {!connected ? <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Supabase 환경변수를 설정하면 실시간 데이터가 표시됩니다.</p> : null}
        {error ? <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

        <section aria-label="Topic 목록" aria-busy={isPending} className="mt-5 space-y-4 sm:mt-6">
          {visibleTopics.length ? visibleTopics.map((topic) => {
            const isExpanded = expanded.has(topic.id);
            return (
              <article key={topic.id} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_40px_-24px_rgba(15,23,42,0.28)] sm:p-6">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className={`rounded-full px-2.5 py-1 ring-1 ring-inset ${statusStyles[topic.status]}`}>{topic.status}</span>
                  <span className="text-slate-500">{countryNames[topic.country] ?? topic.country}</span>
                  <span aria-hidden="true" className="text-slate-300">/</span>
                  <span className="text-slate-500">{categoryNames[topic.category] ?? topic.category}</span>
                  {!topic.isRead ? <span className="ml-auto flex items-center gap-1.5 text-indigo-700"><span className="size-1.5 rounded-full bg-indigo-600" aria-hidden="true" />안 읽음</span> : null}
                </div>
                <h2 className="mt-5 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">{topic.title}</h2>
                {topic.originalTitle !== topic.title ? <p className="mt-1 text-sm text-slate-400">원문 · {topic.originalTitle}</p> : null}
                {Object.keys(topic.details).length ? (
                  <dl className="mt-4 grid gap-x-6 gap-y-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                    {Object.entries(topic.details).map(([key, value]) => (
                      <div key={key} className="min-w-0">
                        <dt className="text-xs font-semibold text-slate-400">{topic.category === "festival" && key === "type" ? "행사성격" : detailLabels[key] ?? key}</dt>
                        <dd className="mt-0.5 break-words text-sm font-medium text-slate-700">{formatKoreanDateText(value)}</dd>
                      </div>
                    ))}
                    {topic.category === "festival" ? <FestivalDday details={topic.details} /> : null}
                  </dl>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-2 text-sm">
                  <button type="button" onClick={() => mutateTopic(topic.id, "read", !topic.isRead)} className="rounded-full bg-slate-100 px-3 py-2 font-medium text-slate-700 hover:bg-slate-200">{topic.isRead ? "안 읽음" : "읽음"}</button>
                  <button type="button" onClick={() => mutateTopic(topic.id, "saved", !topic.isSaved)} className="rounded-full bg-slate-100 px-3 py-2 font-medium text-slate-700 hover:bg-slate-200">{topic.isSaved ? "저장 해제" : "저장"}</button>
                  <button type="button" onClick={() => mutateTopic(topic.id, "ignored", true)} className="rounded-full bg-slate-100 px-3 py-2 font-medium text-slate-500 hover:bg-slate-200">관심없음</button>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
                  <button type="button" onClick={() => toggleExpanded(topic.id)} aria-expanded={isExpanded} className="font-semibold text-indigo-700 hover:text-indigo-900">{topic.itemCount}건의 관련 원문 {isExpanded ? "접기" : "보기"}</button>
                  <time dateTime={topic.lastUpdatedAt} className="text-slate-500">{formatTimestamp(topic.lastUpdatedAt)}</time>
                </div>
                {isExpanded ? (
                  <ul className="mt-4 divide-y divide-slate-100 rounded-xl bg-slate-50 px-4">
                    {topic.items.map((entry) => (
                      <li key={entry.id} className="py-3">
                        <a href={entry.url} target="_blank" rel="noreferrer" className="font-medium text-slate-800 hover:text-indigo-700 hover:underline">{entry.title}</a>
                        <p className="mt-1 text-xs text-slate-500">{entry.sourceName} · {formatTimestamp(entry.publishedAt ?? entry.detectedAt)}</p>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            );
          }) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <p className="font-semibold text-slate-800">조건에 맞는 Topic이 없습니다.</p>
              <p className="mt-2 text-sm text-slate-500">수집 결과가 저장되면 이곳에 표시됩니다.</p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function FestivalDday({ details }: { details: Record<string, string> }) {
  const date = details.period?.match(/20\d{2}-\d{2}-\d{2}/)?.[0];
  if (!date) return null;
  const today = new Date();
  const target = new Date(`${date}T00:00:00Z`);
  const diff = Math.ceil((target.getTime() - Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())) / 86_400_000);
  return <div><dt className="text-xs font-semibold text-slate-400">D-Day</dt><dd className="mt-0.5 text-sm font-semibold text-indigo-700">{diff === 0 ? "D-Day" : diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`}</dd></div>;
}

function navClass(active: boolean) {
  return `border-b-2 px-2 pb-3 text-center text-sm font-semibold transition sm:px-1 sm:pb-4 ${active ? "border-cyan-300 text-white" : "border-transparent text-slate-400 hover:text-slate-200"}`;
}

function formatTimestamp(value: string) {
  return formatKoreanDateText(value);
}

function FilterGroup<T extends string>({ label, options, selected, onSelect }: {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: string;
  onSelect: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <legend className="w-16 shrink-0 text-sm font-semibold text-slate-700 sm:float-left">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option.value} type="button" onClick={() => onSelect(option.value)} aria-pressed={selected === option.value} className={`min-h-10 rounded-full px-3.5 text-sm font-medium transition ${selected === option.value ? "bg-[#0b1f33] text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"}`}>{option.label}</button>
        ))}
      </div>
    </fieldset>
  );
}
