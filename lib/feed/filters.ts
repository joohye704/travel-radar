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

export function feedCounts(topics: readonly FeedTopic[]) {
  let unread = 0;
  let urgent = 0;
  let updatedToday = 0;
  const today = new Date().toISOString().slice(0, 10);
  for (const topic of topics) {
    if (!topic.isRead && !topic.isIgnored) unread += 1;
    if (topic.status === "URGENT" && !topic.isIgnored) urgent += 1;
    if (topic.lastUpdatedAt.slice(0, 10) === today && !topic.isIgnored) updatedToday += 1;
  }
  return { unread, urgent, updatedToday };
}
