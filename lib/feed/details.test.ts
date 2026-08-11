import { describe, expect, it } from "vitest";
import { aggregateTopicDetails, formatKoreanDateText, type FeedDetailItem } from "./details";

const item = (overrides: Partial<FeedDetailItem> = {}): FeedDetailItem => ({
  region: "Kumamoto Region, Kumamoto Prefecture",
  publishedAt: "2026-08-11T20:28:00.000Z",
  detectedAt: "2026-08-11T20:29:00.000Z",
  eventStart: null,
  eventEnd: null,
  details: {},
  ...overrides,
});

describe("feed detail aggregation", () => {
  it("summarizes every earthquake item in a topic", () => {
    const details = aggregateTopicDetails({
      category: "disaster",
      eventType: "earthquake",
      topicDetails: {},
      translatedTopicDetails: {},
      translationStatus: "pending",
      items: [
        item({ details: { region: "Kumamoto Region, Kumamoto Prefecture", magnitude: "3.2", intensity: "2" } }),
        item({ publishedAt: "2026-08-11T22:22:00.000Z", details: { region: "Kumamoto Region, Kumamoto Prefecture", magnitude: "4.4", intensity: "4" } }),
      ],
    });

    expect(details).toMatchObject({
      region: "Kumamoto Region, Kumamoto Prefecture",
      latestOccurrence: "2026-08-11T22:22:00.000Z",
      occurrenceCount: "2건",
      maxMagnitude: "4.4",
      maxIntensity: "4",
    });
  });

  it("uses stored festival details and hides a generic type", () => {
    const details = aggregateTopicDetails({
      category: "festival",
      eventType: "festival",
      topicDetails: { description: "Cherry blossoms fill the park" },
      translatedTopicDetails: { description: "공원을 가득 채운 벚꽃" },
      translationStatus: "translated",
      items: [item({
        region: "Hirosaki, Aomori",
        details: { period: "late April to early May", type: "Festival / Event", description: "Cherry blossoms fill the park" },
      })],
    });

    expect(details).toEqual({
      region: "Hirosaki, Aomori",
      period: "late April to early May",
      description: "공원을 가득 채운 벚꽃",
    });
  });

  it("merges core values for other multi-item topics", () => {
    const details = aggregateTopicDetails({
      category: "transport",
      eventType: "transport",
      topicDetails: {},
      translatedTopicDetails: {},
      translationStatus: "pending",
      items: [item({ details: { line: "Yamanote Line", status: "Delayed" } }), item({ details: { line: "Yamanote Line", status: "Suspended" } })],
    });
    expect(details).toMatchObject({ line: "Yamanote Line", status: "Delayed · Suspended" });
  });

  it("formats ISO dates without exposing ISO text", () => {
    expect(formatKoreanDateText("2026-08-11T22:22:00.123456+00:00 ~ 2026-08-12")).toBe("2026. 8. 12. 07:22 ~ 2026. 8. 12.");
  });
});
