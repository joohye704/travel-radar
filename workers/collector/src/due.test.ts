import { describe, expect, it } from "vitest";
import { dueSources, isSourceDue, type SchedulableSource } from "./due";

const source = (overrides: Partial<SchedulableSource> = {}): SchedulableSource => ({
  id: "source-1",
  active: true,
  check_interval: 15,
  last_checked_at: "2026-08-11T00:00:00.000Z",
  fail_count: 0,
  ...overrides,
});

describe("Cloudflare collector schedule", () => {
  const now = new Date("2026-08-11T01:00:00.000Z");

  it("runs a source that has never been checked", () => {
    expect(isSourceDue(source({ last_checked_at: null }), now)).toBe(true);
  });

  it("skips inactive and not-yet-due sources", () => {
    expect(isSourceDue(source({ active: false }), now)).toBe(false);
    expect(isSourceDue(source({ check_interval: 60, last_checked_at: "2026-08-11T00:15:00Z" }), now)).toBe(false);
  });

  it.each([15, 30, 60])("supports the %d minute cadence", (minutes) => {
    expect(isSourceDue(source({ check_interval: minutes }), now)).toBe(true);
  });

  it("returns only due sources", () => {
    expect(dueSources([
      source({ id: "due" }),
      source({ id: "later", check_interval: 60, last_checked_at: "2026-08-11T00:30:00Z" }),
      source({ id: "off", active: false }),
    ], now).map((item) => item.id)).toEqual(["due"]);
  });
});
