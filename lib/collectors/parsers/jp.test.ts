import { describe, expect, it } from "vitest";
import { parseJntoEvents } from "./jp";
import type { CollectorParseInput } from "../types";

const source: CollectorParseInput["source"] = {
  id: "jp-jnto-events",
  name: "JNTO Events",
  url: "https://www.japan.travel/en/see-and-do/festivals-and-events/",
  country: "JP",
  category: "festival",
  collectorType: "EVENT_LIST",
  failCount: 0,
};

describe("JNTO event parser", () => {
  it("keeps EVENT cards and excludes SPOT/MAJOR cards", () => {
    const body = `<main>
      <a href="spot/526/">EVENT Festivals & Events <h3>Hirosaki Cherry Blossom Festival</h3></a>
      <a href="spot/862/">SPOT Nature Kikko Park</a>
      <a href="spot/985/">MAJOR Nature Mt. Yoshino</a>
    </main>`;
    const items = parseJntoEvents({
      source,
      payload: { body, contentType: "text/html", status: 200, finalUrl: "https://www.japan.travel/en/things-to-do/attraction/seasonal-event/" },
    });

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: "Hirosaki Cherry Blossom Festival",
      url: "https://www.japan.travel/en/spot/526/",
      eventType: "festival",
    });
  });
});
