import { describe, expect, it } from "vitest";
import { buildTopicCandidate, groupRadarItems, topicTimeWindow } from "./grouping";
import { normalizeEntity, normalizeRegion, normalizeTitle } from "./normalization";
import type { TopicGroupingItem } from "./types";

const item = (overrides: Partial<TopicGroupingItem> = {}): TopicGroupingItem => ({
  id: "item-1",
  title: "Heavy Rain Warning - Okinawa",
  country: "JP",
  category: "weather",
  region: "Okinawa",
  detectedAt: "2026-08-11T00:00:00.000Z",
  publishedAt: "2026-08-11T00:00:00.000Z",
  ...overrides,
});

describe("topic normalization", () => {
  it("normalizes case, width, dates, punctuation and status words", () => {
    expect(normalizeTitle(" ＪＲ EAST: Delay! 2026-08-11 ")).toBe("jr east delay");
    expect(normalizeEntity("Official WARNING: Okinawa Heavy Rain Update")).toBe("okinawa-heavy-rain");
  });

  it("normalizes missing and explicit regions", () => {
    expect(normalizeRegion(null)).toBe("global");
    expect(normalizeRegion("New Taipei City")).toBe("new-taipei-city");
  });
});

describe("topic time windows", () => {
  it.each([
    ["weather", "72h-"],
    ["disaster", "72h-"],
    ["transport", "48h-"],
    ["aviation", "48h-"],
    ["entry", "policy"],
  ])("uses the configured %s window", (category, prefix) => {
    expect(topicTimeWindow(item({ category }))).toMatch(new RegExp(`^${prefix}`));
  });

  it("groups festivals by event year", () => {
    expect(topicTimeWindow(item({ category: "festival", eventStart: "2027-02-01" }))).toBe("year-2027");
  });

  it("groups earthquakes into six-hour windows", () => {
    expect(topicTimeWindow(item({ category: "disaster", eventType: "earthquake", publishedAt: "2026-08-11T22:22:00Z" }))).toBe("6h-2026-08-11T18:00:00.000Z");
  });
});

describe("topic grouping", () => {
  it("includes every required component in a deterministic key", () => {
    const topic = buildTopicCandidate(item());
    expect(decodeURIComponent(topic.topicKey)).toContain("jp:weather:heavy-rain-okinawa:okinawa:72h-");
  });

  it("groups matching items and separates a different region", () => {
    const groups = groupRadarItems([
      item({ id: "1" }),
      item({ id: "2", title: "Heavy rain - Okinawa update", publishedAt: "2026-08-11T12:00:00Z" }),
      item({ id: "3", region: "Tokyo" }),
    ]);
    expect(groups.size).toBe(2);
    expect([...groups.values()].map((group) => group.length).sort()).toEqual([1, 2]);
  });

  it("separates matching entities across time-window boundaries", () => {
    const groups = groupRadarItems([
      item({ id: "1", publishedAt: "2026-08-09T00:00:00Z" }),
      item({ id: "2", publishedAt: "2026-08-13T00:00:00Z" }),
    ]);
    expect(groups.size).toBe(2);
  });

  it("keeps the same festival in one topic for the event year", () => {
    const groups = groupRadarItems([
      item({ id: "1", title: "Shanghai Tourism Festival", category: "festival", eventStart: "2026-09-01", publishedAt: "2026-01-10" }),
      item({ id: "2", title: "Shanghai Tourism Festival Update", category: "festival", eventStart: "2026-09-20", publishedAt: "2026-08-10" }),
    ]);
    expect(groups.size).toBe(1);
  });

  it("groups different JMA event ids by earthquake region and six-hour bucket", () => {
    const groups = groupRadarItems([
      item({ id: "1", category: "disaster", eventType: "earthquake", eventKey: "earthquake:20260811202530", region: "Kumamoto Region, Kumamoto Prefecture", publishedAt: "2026-08-11T20:28:00Z" }),
      item({ id: "2", category: "disaster", eventType: "earthquake", eventKey: "earthquake:20260811221917", region: "Kumamoto Region, Kumamoto Prefecture", publishedAt: "2026-08-11T22:22:00Z" }),
    ]);
    expect(groups.size).toBe(1);
    const topic = buildTopicCandidate([...groups.values()][0][0]);
    expect(decodeURIComponent(topic.topicKey)).toBe("jp:disaster:earthquake:kumamoto-region-kumamoto-prefecture:6h-2026-08-11T18:00:00.000Z");
  });
});
