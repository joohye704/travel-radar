import { describe, expect, it } from "vitest";
import { feedCounts, filterTopics } from "./filters";
import type { FeedTopic } from "./types";

const topic = (overrides: Partial<FeedTopic> = {}): FeedTopic => ({
  id: "topic-1",
  country: "JP",
  category: "weather",
  region: null,
  title: "Typhoon warning",
  originalTitle: "Typhoon warning",
  eventType: "typhoon",
  details: {},
  translationStatus: "translated",
  itemCount: 1,
  lastUpdatedAt: new Date().toISOString(),
  isRead: false,
  isSaved: false,
  isIgnored: false,
  status: "URGENT",
  items: [],
  ...overrides,
});

describe("live feed filters", () => {
  const topics = [
    topic({ id: "jp-weather" }),
    topic({ id: "tw-festival", country: "TW", category: "festival", status: "NEW", isSaved: true }),
    topic({ id: "cn-entry", country: "CN", category: "entry", status: "UPDATE", isRead: true }),
    topic({ id: "ignored", isIgnored: true }),
  ];

  it("filters by country and category", () => {
    expect(filterTopics(topics, { country: "TW", category: "festival", unreadOnly: false, savedOnly: false }).map((value) => value.id)).toEqual(["tw-festival"]);
  });

  it("sorts the feed by latest topic update", () => {
    const ordered = filterTopics([
      topic({ id: "older", lastUpdatedAt: "2026-08-10T00:00:00Z" }),
      topic({ id: "newer", lastUpdatedAt: "2026-08-11T00:00:00Z" }),
    ], { country: "ALL", category: "ALL", unreadOnly: false, savedOnly: false });
    expect(ordered.map((value) => value.id)).toEqual(["newer", "older"]);
  });

  it("filters urgent and unread topics", () => {
    expect(filterTopics(topics, { country: "ALL", category: "URGENT", unreadOnly: true, savedOnly: false }).map((value) => value.id)).toEqual(["jp-weather"]);
  });

  it("shows only saved topics in the saved view", () => {
    expect(filterTopics(topics, { country: "ALL", category: "ALL", unreadOnly: false, savedOnly: true }).map((value) => value.id)).toEqual(["tw-festival"]);
  });

  it("always excludes ignored topics and derives counts", () => {
    expect(filterTopics(topics, { country: "ALL", category: "ALL", unreadOnly: false, savedOnly: false })).toHaveLength(3);
    expect(feedCounts(topics)).toMatchObject({ unread: 2, urgent: 1 });
  });

  it("counts today's exposed topics in the Korean timezone", () => {
    const now = new Date("2026-08-11T16:00:00.000Z");
    expect(feedCounts([
      topic({ id: "today", lastUpdatedAt: "2026-08-11T15:30:00.000Z" }),
      topic({ id: "yesterday", lastUpdatedAt: "2026-08-11T14:59:59.999Z" }),
    ], now).updatedToday).toBe(1);
  });
});
