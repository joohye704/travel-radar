import { normalizeEntity, normalizeRegion } from "./normalization";
import { TOPIC_WINDOW_HOURS, type TopicCandidate, type TopicGroupingItem } from "./types";

const HOUR_MS = 60 * 60 * 1000;

function validDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function itemDate(item: TopicGroupingItem): Date {
  return validDate(item.publishedAt) ?? validDate(item.detectedAt) ?? new Date(0);
}

function windowForHours(date: Date, hours: number): string {
  const duration = hours * HOUR_MS;
  const start = Math.floor(date.getTime() / duration) * duration;
  return `${hours}h-${new Date(start).toISOString()}`;
}

export function topicTimeWindow(item: TopicGroupingItem): string {
  const category = item.category.toLocaleLowerCase("en-US");
  const eventType = item.eventType?.toLocaleLowerCase("en-US");

  if (eventType === "typhoon") return "incident";
  if (eventType === "earthquake") return windowForHours(itemDate(item), 6);
  if (category === "entry") return "policy";

  if (category === "festival") {
    const eventDate = validDate(item.eventStart) ?? itemDate(item);
    return `year-${eventDate.getUTCFullYear()}`;
  }

  const hours = TOPIC_WINDOW_HOURS[category as keyof typeof TOPIC_WINDOW_HOURS] ?? 24;
  return windowForHours(itemDate(item), hours);
}

export function createTopicKey(parts: {
  country: string;
  category: string;
  normalizedEntity: string;
  region: string;
  timeWindow: string;
}): string {
  return [
    parts.country.toLocaleLowerCase("en-US"),
    parts.category.toLocaleLowerCase("en-US"),
    parts.normalizedEntity,
    parts.region,
    parts.timeWindow,
  ].map(encodeURIComponent).join(":");
}

export function buildTopicCandidate(item: TopicGroupingItem): TopicCandidate {
  const country = item.country.toLocaleUpperCase("en-US");
  const category = item.category.toLocaleLowerCase("en-US");
  const region = normalizeRegion(item.region);
  const timeWindow = topicTimeWindow(item);
  const eventType = item.eventType?.toLocaleLowerCase("en-US");
  const normalizedEntity = eventType === "earthquake"
    ? "earthquake"
    : normalizeEntity(item.eventKey || item.title);
  const timestamp = itemDate(item).toISOString();

  return {
    topicKey: createTopicKey({ country, category, normalizedEntity, region, timeWindow }),
    country,
    category,
    normalizedEntity,
    region,
    timeWindow,
    title: (item.displayTitle || item.title).normalize("NFKC").replace(/\s+/g, " ").trim(),
    firstDetectedAt: timestamp,
    lastUpdatedAt: timestamp,
    eventKey: eventType === "earthquake"
      ? `earthquake:${region}:${timeWindow}`
      : item.eventKey || normalizedEntity,
    eventType: item.eventType || category,
    details: item.details ?? {},
  };
}

export function groupRadarItems(items: readonly TopicGroupingItem[]): Map<string, TopicGroupingItem[]> {
  const grouped = new Map<string, TopicGroupingItem[]>();
  for (const item of items) {
    const key = buildTopicCandidate(item).topicKey;
    const current = grouped.get(key) ?? [];
    current.push(item);
    grouped.set(key, current);
  }
  return grouped;
}
