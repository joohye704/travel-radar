import { describe, expect, it } from "vitest";
import type { CollectedItem, CollectorSource } from "../collectors/types";
import { structureEvent } from "./structure";

const source = (category: string, id = `test-${category}`): CollectorSource => ({
  id,
  name: "Official source",
  url: "https://example.com",
  country: "JP",
  category,
  collectorType: "LIST",
  failCount: 0,
});

const item = (title: string, overrides: Partial<CollectedItem> = {}): CollectedItem => ({
  title,
  displayTitle: title,
  url: "https://example.com/1",
  publishedAt: "2026-08-11T01:20:00Z",
  contentHash: "hash",
  eventStart: null,
  eventEnd: null,
  eventKey: "",
  eventType: "",
  region: null,
  details: {},
  ...overrides,
});

describe("official event structure", () => {
  it("groups earthquake reports by official event id regardless of magnitude", () => {
    const first = structureEvent(source("disaster"), item("M5.2 earthquake near Hualien", { eventKey: "eq-123", region: "Hualien", details: { magnitude: "5.2" } }));
    const update = structureEvent(source("disaster"), item("M5.4 earthquake near Hualien", { eventKey: "eq-123", region: "Hualien", details: { magnitude: "5.4" } }));
    expect(first.eventKey).toBe(update.eventKey);
    expect(update.details.magnitude).toBe("5.4");
  });

  it("groups the same typhoon by name", () => {
    const first = structureEvent(source("weather", "jp-jma-cyclone"), item("Typhoon MEKKHALA", { details: { name: "MEKKHALA", location: "21.7N 124.7E" } }));
    const update = structureEvent(source("weather", "jp-jma-cyclone"), item("Severe Typhoon MEKKHALA update", { details: { name: "MEKKHALA" } }));
    expect(first.eventKey).toBe("typhoon:mekkhala");
    expect(update.eventKey).toBe(first.eventKey);
  });

  it("uses JR line and cause instead of the whole sentence", () => {
    const result = structureEvent(source("transport", "jp-jr-east"), item("The Yamanote Line is delayed due to signal inspection", { details: { line: "Yamanote Line", status: "Delay", cause: "Signal inspection" } }));
    expect(result.eventKey).toBe("transport:yamanote-line:signal-inspection");
    expect(result.displayTitle).toBe("Yamanote Line · Delay");
  });

  it("groups festival update headlines under the event name", () => {
    const first = structureEvent(source("festival"), item("2026 Shanghai Tourism Festival summer season: Urban exploration highlights"));
    const second = structureEvent(source("festival"), item("37th Shanghai Tourism Festival summer season opens July 8"));
    expect(first.eventKey).toBe("festival:shanghai-tourism-festival");
    expect(second.eventKey).toBe(first.eventKey);
  });

  it("groups numbered weather bulletins as one regional event", () => {
    const tmd = source("weather", "th-tmd-warning");
    const first = structureEvent(tmd, item("Strong Wind-Waves in the upper Andaman Sea No.7 (149/2026)"));
    const next = structureEvent(tmd, item("Strong Wind-Waves in the upper Andaman Sea No.8 (150/2026)"));
    expect(first.eventKey).toBe(next.eventKey);
    expect(first.region).toBe("Thailand");
  });

  it("does not merge unrelated aviation notices when status fields are absent", () => {
    const caac = source("aviation", "cn-caac");
    expect(structureEvent(caac, item("Airport accessibility measures")).eventKey)
      .not.toBe(structureEvent(caac, item("Civil aviation work conference")).eventKey);
  });
});
