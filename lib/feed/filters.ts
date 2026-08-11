import type { FeedFilters, FeedTopic } from "./types";

export function filterTopics(topics: readonly FeedTopic[], filters: FeedFilters): FeedTopic[] {
  return topics.filter((topic) => {
    if (topic.isIgnored) return false;
    if (filters.savedOnly && !topic.isSaved) return false;
    if (filters.unreadOnly && topic.isRead) return false;
    if (filters.country !== "ALL" && topic.country !== filters.country) return false;
    if (filters.category === "URGENT") return topic.status === "URGENT";
    return filters.category === "ALL" || topic.category === filters.category;
  }).sort((a, b) => b.lastUpdatedAt.localeCompare(a.lastUpdatedAt));
}

function koreanDateKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function feedCounts(topics: readonly FeedTopic[], now = new Date()) {
  let unread = 0;
  let urgent = 0;
  let updatedToday = 0;
  const today = koreanDateKey(now);
  for (const topic of topics) {
    if (!topic.isRead && !topic.isIgnored) unread += 1;
    if (topic.status === "URGENT" && !topic.isIgnored) urgent += 1;
    if (koreanDateKey(topic.lastUpdatedAt) === today && !topic.isIgnored) updatedToday += 1;
  }
  return { unread, urgent, updatedToday };
}
