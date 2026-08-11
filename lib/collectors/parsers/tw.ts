import type { CollectedItem, CollectorParseInput } from "../types";
import { absoluteUrl, clean, document, eventDates, isoDate, item, parseState, unique } from "./shared";

type JsonRecord = Record<string, unknown>;

export function parseCwaTyphoon(input: CollectorParseInput): CollectedItem[] {
  if (input.payload.body.trimStart().startsWith("{")) {
    const parsed: unknown = JSON.parse(input.payload.body);
    return unique(findCwaAlerts(parsed).flatMap((row) => {
      const headline = clean(String(row.headline ?? row.title ?? row.event ?? ""));
      const description = row.description as JsonRecord | undefined;
      const typhoonInfos = Array.isArray(description?.["typhoon-info"]) ? description["typhoon-info"] as JsonRecord[] : [];
      const typhoonSections = typhoonInfos.flatMap((entry) => Array.isArray(entry.section) ? entry.section as JsonRecord[] : []);
      const typhoon = typhoonSections.find((entry) => entry.typhoon_name || entry.cwa_typhoon_name) ?? {};
      const analysis = typhoon.analysis as JsonRecord | undefined;
      const prediction = typhoon.prediction as JsonRecord | undefined;
      const name = clean(String(typhoon.typhoon_name ?? typhoon.cwa_typhoon_name ?? ""));
      const number = clean(String(typhoonSections.find((entry) => entry.title === "颱風編號")?.value ?? ""));
      const location = clean(String(analysis?.position ?? ""));
      const route = clean(prediction?.position ? `${location} → ${prediction.position}` : location);
      const affectedAreas = Array.isArray(description?.section)
        ? clean((description.section as JsonRecord[]).filter((entry) => /特報|注意事項/.test(String(entry.title ?? ""))).map((entry) => String(entry.value ?? "")).join(" ")).slice(0, 500)
        : "";
      const title = name ? `Typhoon ${name} · ${headline}` : headline;
      if (!title) return [];
      const url = absoluteUrl(String(row.web ?? input.source.url), input.source.url);
      const publishedAt = isoDate(String(row.sent ?? row.effective ?? row.issueTime ?? ""));
      return [item(title, url, {
        publishedAt,
        eventKey: number || name,
        eventType: "typhoon",
        region: location || null,
        details: {
          name,
          location,
          route,
          affectedAreas,
          timing: clean(`${analysis?.time ?? row.onset ?? ""}${prediction?.time ? ` ~ ${prediction.time}` : ""}`),
        },
      })];
    }));
  }
  return parseState(input, "#Typhoon, .Typhoon, main, #content, body");
}

function findCwaAlerts(value: unknown): JsonRecord[] {
  if (Array.isArray(value)) return value.flatMap(findCwaAlerts);
  if (!value || typeof value !== "object") return [];
  const row = value as JsonRecord;
  const nested = Object.values(row).flatMap(findCwaAlerts);
  return row.headline || row.event ? [row, ...nested] : nested;
}

export function parseCwaQuake(input: CollectorParseInput) {
  if (input.payload.body.trimStart().startsWith("{")) {
    const parsed = JSON.parse(input.payload.body) as {
      records?: { Earthquake?: JsonRecord[] };
    };
    return unique((parsed.records?.Earthquake ?? []).map((row) => {
      const info = (row.EarthquakeInfo ?? {}) as JsonRecord;
      const epicenter = (info.Epicenter ?? {}) as JsonRecord;
      const earthquakeMagnitude = (info.EarthquakeMagnitude ?? {}) as JsonRecord;
      const intensity = (row.Intensity ?? {}) as JsonRecord;
      const shakingAreas = Array.isArray(intensity.ShakingArea)
        ? intensity.ShakingArea as JsonRecord[]
        : [];
      const region = clean(String(epicenter.Location ?? ""));
      const magnitude = clean(String(earthquakeMagnitude.MagnitudeValue ?? ""));
      const maximumIntensity = clean(String(shakingAreas[0]?.AreaIntensity ?? ""));
      const publishedAt = isoDate(String(info.OriginTime ?? row.IssueTime ?? ""));
      const reportContent = clean(String(row.ReportContent ?? ""));
      const title = reportContent || clean(`${region}${magnitude ? ` — M${magnitude}` : ""}`);
      return item(title, absoluteUrl(String(row.Web ?? input.source.url), input.source.url), {
        publishedAt,
        eventKey: clean(String(row.EarthquakeNo ?? publishedAt ?? "")),
        eventType: "earthquake",
        region: region || null,
        details: {
          region,
          magnitude,
          intensity: maximumIntensity,
          time: publishedAt ?? "",
        },
      });
    }).filter((value) => value.title));
  }

  const $ = document(input.payload.body);
  const results = $(".earthquakeInfoBox, .eq-box, table tbody tr").map((_, node) => {
    const row = $(node);
    const anchor = row.find("a").first();
    const title = clean(row.find(".title, h3, h4").first().text() || anchor.text() || row.text());
    if (/Green:\s*not meeting|maximum Intensity above/i.test(title)) return null;
    const publishedAt = isoDate(row.find("time").attr("datetime") || row.find("time, .date").first().text() || row.text());
    const region = clean(title.replace(/(?:magnitude|規模|震度|地震)\s*[0-9.+-]*/gi, " "));
    const magnitude = clean(title.match(/(?:magnitude|規模)\s*([0-9.]+)/i)?.[1]);
    const intensity = clean(title.match(/(?:intensity|震度)\s*([0-9.+-]+)/i)?.[1]);
    const href = absoluteUrl(anchor.attr("href"), input.source.url);
    const eventKey = href.match(/details\/([^/?#]+)/i)?.[1] ?? "";
    return title && (anchor.attr("href") || publishedAt) ? item(title, href, { publishedAt, eventKey, eventType: "earthquake", region: region || null, details: { region, magnitude, intensity, time: publishedAt ?? "" } }) : null;
  }).get().filter((value) => value !== null);
  return unique(results);
}

export function parseTaiwanTourismEvents(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $("a.columnBlock-title").map((_, node) => {
    const anchor = $(node);
    const title = clean(anchor.text());
    const context = clean(anchor.closest("li, .columnBlock").text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), { ...eventDates(context), eventType: "festival" });
  }).get();
  return unique(results);
}

export function parseTaiwanNiaNews(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $(".list li a, ul.list li a").map((_, node) => {
    const anchor = $(node);
    const title = clean(anchor.clone().find("time").remove().end().text());
    const publishedAt = isoDate(anchor.find("time").attr("datetime") || anchor.find("time").text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), { publishedAt, eventType: "entry", details: { change: title } });
  }).get();
  return unique(results);
}
