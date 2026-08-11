import { describe, expect, it, vi } from "vitest";
import { collectSource } from "../collectors/sources/collector";
import { nextScheduledAt, sourceStatus, summarizeSources, toOperationalSource, type SourceDatabaseRow } from "./operations";

const row = (overrides: Partial<SourceDatabaseRow> = {}): SourceDatabaseRow => ({
  id: "10000000-0000-4000-8000-000000000001",
  name: "JMA 태풍",
  country: "JP",
  category: "weather",
  url: "https://www.data.jma.go.jp/multi/cyclone/",
  collector_type: "LIST",
  check_interval: 15,
  priority: "A",
  active: true,
  fail_count: 0,
  last_error: null,
  last_checked_at: "2026-08-11T00:00:00.000Z",
  last_success_at: "2026-08-11T00:00:00.000Z",
  ...overrides,
});

describe("source operations", () => {
  it("classifies healthy and failed sources", () => {
    expect(sourceStatus(row())).toBe("healthy");
    expect(sourceStatus(row({ fail_count: 1, last_error: "timeout" }))).toBe("error");
  });

  it("calculates the next active check", () => {
    expect(nextScheduledAt("2026-08-11T00:00:00.000Z", 15, true)).toBe("2026-08-11T00:15:00.000Z");
    expect(nextScheduledAt("2026-08-11T00:00:00.000Z", 15, false)).toBeNull();
  });

  it("summarizes source counts and the latest detection", () => {
    const sources = [
      toOperationalSource(row(), "jp-jma-cyclone"),
      toOperationalSource(row({ id: "2", fail_count: 2 }), "jp-jma-warning"),
    ];
    expect(summarizeSources(sources, "2026-08-11T03:00:00Z")).toEqual({
      total: 2,
      healthy: 1,
      error: 1,
      recentDetectedAt: "2026-08-11T03:00:00Z",
    });
  });

  it("uses the database fail count for a manual collection failure", async () => {
    const result = await collectSource("jp-jma-cyclone", {
      fetcher: vi.fn().mockRejectedValue(new Error("network unavailable")),
      now: () => new Date("2026-08-11T04:00:00Z"),
    }, { failCount: 3 });
    expect(result.ok).toBe(false);
    expect(result.sourceUpdate).toMatchObject({ failCount: 4, lastError: "network unavailable" });
  });
});
