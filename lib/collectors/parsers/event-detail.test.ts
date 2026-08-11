import { describe, expect, it, vi } from "vitest";
import { enrichEventDetails } from "./event-detail";
import { item } from "./shared";
import type { CollectorSource } from "../types";

const source: CollectorSource = {
  id: "jp-jnto-events",
  name: "JNTO Events",
  url: "https://www.japan.travel/en/see-and-do/festivals-and-events/",
  country: "JP",
  category: "festival",
  collectorType: "EVENT_LIST",
  failCount: 0,
};

describe("event detail enrichment", () => {
  it("extracts JNTO address, textual period and short description", async () => {
    const html = `<main>
      <div class="mod-keyvisual-detail__location"><p>1-1 Shimoshirogane-cho, Hirosaki-shi, Aomori-ken</p></div>
      <h2 class="mod-wysiwyg__lead">Cherry blossoms fill Hirosaki Park</h2>
      <p class="mod-wysiwyg__text">The festival is held from late April to early May.</p>
    </main>`;
    const [result] = await enrichEventDetails(
      source,
      [item("Hirosaki Cherry Blossom Festival", "https://www.japan.travel/en/spot/526/", { eventType: "festival" })],
      vi.fn(async () => new Response(html, { status: 200 })),
    );

    expect(result.region).toContain("Hirosaki-shi");
    expect(result.details).toMatchObject({
      location: expect.stringContaining("Aomori-ken"),
      period: "from late April to early May",
      description: "Cherry blossoms fill Hirosaki Park",
    });
  });
});
