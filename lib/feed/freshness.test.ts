import { describe, expect, it } from "vitest";
import { isPublishedWithinLiveWindow, recentPublishedItems } from "./freshness";

const now = new Date("2026-08-12T12:00:00.000Z");

describe("live feed 48-hour freshness", () => {
  it("includes the exact 48-hour boundary", () => {
    expect(isPublishedWithinLiveWindow("2026-08-10T12:00:00.000Z", now)).toBe(true);
  });

  it("excludes one millisecond before the boundary", () => {
    expect(isPublishedWithinLiveWindow("2026-08-10T11:59:59.999Z", now)).toBe(false);
  });

  it("excludes missing, invalid and future publication times", () => {
    expect(isPublishedWithinLiveWindow(null, now)).toBe(false);
    expect(isPublishedWithinLiveWindow("invalid", now)).toBe(false);
    expect(isPublishedWithinLiveWindow("2026-08-12T12:00:00.001Z", now)).toBe(false);
  });

  it("keeps and sorts only recent published items", () => {
    const items = recentPublishedItems([
      { id: "old", published_at: "2026-08-10T11:59:59.999Z" },
      { id: "boundary", published_at: "2026-08-10T12:00:00.000Z" },
      { id: "latest", published_at: "2026-08-12T11:00:00.000Z" },
      { id: "missing", published_at: null },
    ], now);
    expect(items.map((item) => item.id)).toEqual(["latest", "boundary"]);
  });
});
