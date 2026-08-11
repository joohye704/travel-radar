import { describe, expect, it } from "vitest";

describe.skipIf(process.env.REPROCESS_V02 !== "1")("Travel Radar v0.2 reprocessing", () => {
  it("regroups existing items and fills the translation cache", async () => {
    const { reprocessV02 } = await import("./reprocess-v02");
    const result = await reprocessV02();
    console.log(JSON.stringify(result));
    expect(result.processed).toBeGreaterThan(0);
    expect(result.afterTopics).toBeGreaterThan(0);
  }, 300_000);
});
