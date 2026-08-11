import type { CollectorParseInput } from "../types";
import { absoluteUrl, clean, document, eventDates, isoDate, item, unique } from "./shared";

export function parseChinaNia(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $("li a[href*='content.html']").map((_, node) => {
    const anchor = $(node);
    const title = clean(anchor.find("p").first().text() || anchor.text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), {
      publishedAt: isoDate(anchor.find("span.listTwPubTime, time").first().text()),
      eventType: "entry",
      details: { change: title },
    });
  }).get();
  return unique(results);
}

export function parseCaac(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $("#news .n_box, #news .n_panel, a[href*='/English/News/']").map((_, node) => {
    const row = $(node);
    const anchor = row.is("a") ? row : row.find("a").first();
    const title = clean(row.find(".n_tit").first().text() || anchor.text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), {
      publishedAt: isoDate(row.find("p.p_t15, time, .date").first().text()),
      eventType: "aviation",
      details: { operator: "CAAC", status: title },
    });
  }).get();
  return unique(results);
}

export function parseShanghaiFestivals(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $("ul.picTextList.squarePicList li a, a[href*='/en-FestivalsCelebrations/']").map((_, node) => {
    const anchor = $(node);
    const title = clean(anchor.find("h2, h3, h4, .title").first().text() || anchor.text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), { ...eventDates(clean(anchor.closest("li").text())), eventType: "festival" });
  }).get();
  return unique(results);
}
