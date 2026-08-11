import type { Json } from "@/types/database";

export type FeedDetailItem = {
  region: string | null;
  publishedAt: string | null;
  detectedAt: string;
  eventStart: string | null;
  eventEnd: string | null;
  details: Json;
};

type AggregateInput = {
  category: string;
  eventType: string;
  topicDetails: Json;
  translatedTopicDetails: Json;
  translationStatus: string;
  items: FeedDetailItem[];
};

export function stringDetails(value: Json): Record<string, string> {
  if (!value || Array.isArray(value) || typeof value !== "object") return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string" && Boolean(entry[1].trim())));
}

function unique(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))];
}

function joined(values: Array<string | null | undefined>): string {
  const entries = unique(values);
  if (entries.length <= 3) return entries.join(" · ");
  return `${entries.slice(0, 3).join(" · ")} 외 ${entries.length - 3}건`;
}

function numericMaximum(values: Array<string | null | undefined>): string {
  return unique(values).sort((a, b) => numericScore(b) - numericScore(a))[0] ?? "";
}

function numericScore(value: string): number {
  const number = Number(value.match(/\d+(?:\.\d+)?/)?.[0] ?? Number.NEGATIVE_INFINITY);
  if (!Number.isFinite(number)) return Number.NEGATIVE_INFINITY;
  return number + (value.includes("+") ? 0.1 : value.includes("-") ? -0.1 : 0);
}

function latestDate(items: FeedDetailItem[]): string {
  return items
    .map((item) => item.publishedAt ?? item.detectedAt)
    .filter(Boolean)
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? "";
}

function eventPeriod(items: FeedDetailItem[], storedPeriods: string[]): string {
  if (storedPeriods.length) return joined(storedPeriods);
  const starts = items.map((item) => item.eventStart).filter((value): value is string => Boolean(value)).sort();
  const ends = items.map((item) => item.eventEnd).filter((value): value is string => Boolean(value)).sort();
  const start = starts[0];
  const end = ends.at(-1) ?? start;
  if (!start) return "";
  return start === end ? start : `${start} ~ ${end}`;
}

function meaningfulFestivalType(value: string): boolean {
  const normalized = value.toLocaleLowerCase("en-US").replace(/\s+/g, " ").trim();
  return !["festival / event", "festival/event", "festival & event", "festival", "event"].includes(normalized);
}

export function aggregateTopicDetails(input: AggregateInput): Record<string, string> {
  const rawTopic = stringDetails(input.topicDetails);
  const translatedTopic = input.translationStatus === "translated" ? stringDetails(input.translatedTopicDetails) : {};
  const itemDetails = input.items.map((item) => stringDetails(item.details));
  const values = (key: string) => unique(itemDetails.map((details) => details[key]));
  const cached = (key: string, rawValue: string) => rawValue && rawTopic[key] === rawValue && translatedTopic[key]
    ? translatedTopic[key]
    : rawValue;

  if (input.eventType === "earthquake") {
    const region = joined(input.items.map((item) => item.region).concat(values("region")));
    const magnitude = numericMaximum(values("magnitude"));
    const intensity = numericMaximum(values("intensity"));
    return Object.fromEntries(Object.entries({
      region: cached("region", region),
      latestOccurrence: latestDate(input.items),
      occurrenceCount: `${input.items.length}건`,
      maxMagnitude: magnitude,
      maxIntensity: intensity,
    }).filter((entry): entry is [string, string] => Boolean(entry[1])));
  }

  if (input.category === "festival") {
    const rawRegion = joined([...values("location"), ...values("region"), ...input.items.map((item) => item.region)]);
    const rawPeriod = eventPeriod(input.items, values("period"));
    const rawType = values("type").find(meaningfulFestivalType) ?? "";
    const rawDescription = values("description").sort((a, b) => b.length - a.length)[0]?.slice(0, 160) ?? "";
    return Object.fromEntries(Object.entries({
      region: cached(rawTopic.location === rawRegion ? "location" : "region", rawRegion),
      period: cached("period", rawPeriod),
      type: cached("type", rawType),
      description: cached("description", rawDescription),
    }).filter((entry): entry is [string, string] => Boolean(entry[1])));
  }

  const keys = new Set(itemDetails.flatMap((details) => Object.keys(details)));
  const aggregated: Record<string, string> = {};
  for (const key of keys) {
    const candidates = values(key);
    const rawValue = key === "magnitude" || key === "intensity"
      ? numericMaximum(candidates)
      : joined(candidates);
    if (rawValue) aggregated[key] = cached(key, rawValue);
  }
  return aggregated;
}

const koreanDateTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatKoreanDateText(value: string): string {
  return value
    .replace(/20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})/g, (match) => {
      const date = new Date(match);
      return Number.isNaN(date.getTime()) ? match : koreanDateTime.format(date);
    })
    .replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (_, year: string, month: string, day: string) => `${year}. ${Number(month)}. ${Number(day)}.`);
}
