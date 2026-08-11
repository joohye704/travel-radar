import { describe, expect, it, vi } from "vitest";
import { collectSource } from "./sources/collector";
import { TRAVEL_RADAR_SOURCES } from "./sources/registry";
import { SOURCE_FIXTURES } from "./__fixtures__/source-fixtures";

describe("initial official sources", () => {
  it("registers exactly 15 unique sources", () => {
    expect(TRAVEL_RADAR_SOURCES).toHaveLength(15);
    expect(new Set(TRAVEL_RADAR_SOURCES.map((source) => source.id)).size).toBe(15);
  });

  for (const source of TRAVEL_RADAR_SOURCES) {
    it(`parses ${source.name} without an external request`, async () => {
      const fetcher = vi.fn(async () => new Response(SOURCE_FIXTURES[source.id], {
        status: 200,
        headers: { "content-type": source.fetchUrl || source.fetchUrls ? "application/json" : "text/html" },
      }));

      const result = await collectSource(source.id, {
        fetcher,
        now: () => new Date("2026-08-11T00:00:00.000Z"),
        variables: { CWA_API_KEY: "test-cwa-key" },
      });

      expect(fetcher.mock.calls.length).toBeGreaterThanOrEqual(source.fetchUrls?.length ?? 1);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.items.length).toBeGreaterThanOrEqual(1);
      expect(result.items[0]).toMatchObject({
        title: expect.any(String),
        url: expect.stringMatching(/^https?:\/\//),
        contentHash: expect.stringMatching(/^fnv1a-/),
      });
    });
  }

  it("requires a CWA OpenData key before requesting the official API", async () => {
    const fetcher = vi.fn();
    const result = await collectSource("tw-cwa-typhoon", { fetcher });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("Missing CWA_API_KEY");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sends the CWA key only to the official OpenData endpoint", async () => {
    const fetcher = vi.fn(async () => new Response(SOURCE_FIXTURES["tw-cwa-typhoon"], {
      status: 200,
      headers: { "content-type": "application/json" },
    }));
    const result = await collectSource("tw-cwa-typhoon", {
      fetcher,
      variables: { CWA_API_KEY: "test-cwa-key" },
    });

    expect(result.ok).toBe(true);
    expect(fetcher).toHaveBeenCalledWith(
      "https://opendata.cwa.gov.tw/api/v1/rest/datastore/W-C0034-001?Authorization=test-cwa-key",
      expect.any(Object),
    );
  });
});
