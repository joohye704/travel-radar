import { describe, expect, it } from "vitest";
import { deduplicationKey, fingerprintFor, hasMeaningfulChange, isUrgent, statusFor } from "./fingerprint";
import type { CollectedItem } from "../types";

const item = (overrides: Partial<CollectedItem> = {}): CollectedItem => ({
  title: "Airport operations notice",
  displayTitle: "Airport operations notice",
  url: "",
  publishedAt: "2026-08-11T00:00:00.000Z",
  contentHash: null,
  eventStart: null,
  eventEnd: null,
  eventKey: "aviation:airport-operations",
  eventType: "aviation",
  region: null,
  details: {},
  ...overrides,
});

describe("collector persistence decisions", () => {
  it("creates a stable fallback fingerprint", () => {
    expect(fingerprintFor(item())).toBe(fingerprintFor(item()));
    expect(fingerprintFor(item({ title: "Different notice" }))).not.toBe(fingerprintFor(item()));
  });

  it("prefers the parser content hash", () => {
    expect(fingerprintFor(item({ contentHash: "source-hash" }))).toBe("source-hash");
  });

  it("uses source URL first and falls back to fingerprint", () => {
    expect(deduplicationKey(item({ url: "https://example.com/news/1" }))).toEqual({
      kind: "url",
      value: "https://example.com/news/1",
    });
    expect(deduplicationKey(item()).kind).toBe("fingerprint");
  });

  it("assigns NEW, UPDATE and URGENT states", () => {
    expect(statusFor({ category: "festival", title: "Summer festival", existing: false })).toBe("NEW");
    expect(statusFor({ category: "entry", title: "Entry notice", existing: true })).toBe("UPDATE");
    expect(statusFor({ category: "disaster", title: "Earthquake", existing: false })).toBe("URGENT");
    expect(isUrgent("weather", "Typhoon warning")).toBe(true);
  });

  it("detects meaningful updates", () => {
    const incoming = item();
    expect(hasMeaningfulChange({
      title: incoming.title,
      publishedAt: incoming.publishedAt,
      contentHash: incoming.contentHash,
      eventStart: incoming.eventStart,
      eventEnd: incoming.eventEnd,
    }, incoming)).toBe(false);
    expect(hasMeaningfulChange({
      title: "Old title",
      publishedAt: incoming.publishedAt,
      contentHash: incoming.contentHash,
      eventStart: incoming.eventStart,
      eventEnd: incoming.eventEnd,
    }, incoming)).toBe(true);
  });
});
