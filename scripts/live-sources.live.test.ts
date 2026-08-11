import { describe, expect, it } from "vitest";

describe.skipIf(process.env.LIVE_VALIDATION !== "1")("15 official live sources", () => {
  it("collects and persists every registered source", async () => {
    const [{ createClient }, { collectSource }, { saveCollectionResult }, { TRAVEL_RADAR_SOURCES }] = await Promise.all([
      import("@supabase/supabase-js"),
      import("../lib/collectors/sources/collector"),
      import("../lib/collectors/persistence/database"),
      import("../lib/collectors/sources/registry"),
    ]);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error("Missing live validation environment");
    const client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const collected = await Promise.all(TRAVEL_RADAR_SOURCES.map(async (source) => ({
      source,
      result: await collectSource(source.id, {
        signal: AbortSignal.timeout(60_000),
        variables: { CWA_API_KEY: process.env.CWA_API_KEY },
      }),
    })));
    for (const entry of collected) {
      if (!entry.result.ok && /timeout|aborted/i.test(entry.result.error)) {
        entry.result = await collectSource(entry.source.id, {
          signal: AbortSignal.timeout(120_000),
          variables: { CWA_API_KEY: process.env.CWA_API_KEY },
        });
      }
    }
    const failures = collected.filter((entry) => !entry.result.ok).map((entry) => ({ source: entry.source.id, error: entry.result.ok ? "" : entry.result.error }));
    expect(failures).toEqual([]);
    const empty = collected.filter((entry) => entry.result.ok && entry.result.items.length === 0).map((entry) => entry.source.id);
    expect(empty).toEqual([]);
    const invalidDates = collected.flatMap((entry) => entry.result.items.flatMap((item) =>
      [item.eventStart, item.eventEnd]
        .filter((date): date is string => Boolean(date) && Number.isNaN(Date.parse(`${date}T00:00:00Z`)))
        .map((date) => ({ source: entry.source.id, title: item.title, date })),
    ));
    expect(invalidDates).toEqual([]);
    const reversedRanges = collected.flatMap((entry) => entry.result.items
      .filter((item) => item.eventStart && item.eventEnd && item.eventStart > item.eventEnd)
      .map((item) => ({ source: entry.source.id, title: item.title, start: item.eventStart, end: item.eventEnd })));
    expect(reversedRanges).toEqual([]);
    for (const entry of collected) await saveCollectionResult(client, entry.result);
  }, 180_000);
});
