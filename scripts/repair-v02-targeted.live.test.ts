import { describe, expect, it } from "vitest";

describe.skipIf(process.env.REPAIR_V02_TARGETED !== "1")("targeted v0.2 repair", () => {
  it("regroups earthquakes and refreshes JNTO events", async () => {
    const { repairV02Targeted } = await import("./repair-v02-targeted");
    const result = await repairV02Targeted();
    console.log(JSON.stringify(result));
    expect(result.earthquake.items).toBeGreaterThan(0);
    expect(result.earthquake.afterTopics).toBeLessThanOrEqual(result.earthquake.beforeTopics);
    expect(result.jnto.collected).toBeGreaterThan(0);
    expect(result.jnto.sample).not.toBeNull();
  }, 300_000);
});
