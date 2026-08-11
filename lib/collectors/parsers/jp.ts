import type { CollectedItem, CollectorParseInput } from "../types";
import { absoluteUrl, clean, contentHash, document, eventDates, isoDate, item, slotPayloads, unique } from "./shared";

type JsonRecord = Record<string, unknown>;

function jsonRows(input: CollectorParseInput): JsonRecord[] {
  const slots = slotPayloads(input);
  if (slots.length) {
    return slots.flatMap((slot) => {
      const values = Array.isArray(slot.data) ? slot.data : [slot.data];
      return values
        .filter((value): value is JsonRecord => Boolean(value) && typeof value === "object")
        .map((value) => ({ ...value, __sourceUrl: slot.sourceUrl }));
    });
  }
  const parsed: unknown = JSON.parse(input.payload.body);
  const rows = Array.isArray(parsed)
    ? parsed
    : Object.values((parsed as JsonRecord).items ?? (parsed as JsonRecord).data ?? parsed as JsonRecord);
  return rows.filter((value): value is JsonRecord => Boolean(value) && typeof value === "object");
}

export function parseJmaCyclone(input: CollectorParseInput): CollectedItem[] {
  return unique(jsonRows(input).flatMap((row) => {
    const name = clean(String(row.name ?? ""));
    const meteorologicalInfos = Array.isArray(row.meteorologicalInfos) ? row.meteorologicalInfos as JsonRecord[] : [];
    const firstInfo = meteorologicalInfos[0];
    const lastInfo = meteorologicalInfos.at(-1);
    const classPart = firstInfo?.classPart as JsonRecord | undefined;
    const firstCenter = firstInfo?.centerPart as JsonRecord | undefined;
    const lastCenter = lastInfo?.centerPart as JsonRecord | undefined;
    const intensity = clean(String(classPart?.intensityAndTyphoonClass ?? classPart?.typhoonClassName ?? ""));
    const title = name ? `Typhoon ${name}${intensity ? ` — ${intensity}` : ""}` : intensity || "Tropical Cyclone Information";
    const number = clean(String(row.number ?? ""));
    const sourceUrl = clean(String(row.__sourceUrl ?? ""));
    const slot = sourceUrl.match(/\/(\d+)_en\.json/i)?.[1] ?? "active";
    const location = clean(`${firstCenter?.coordinateLat ?? ""} ${firstCenter?.coordinateLon ?? ""}`);
    const forecastLocation = clean(`${lastCenter?.coordinateLat ?? ""} ${lastCenter?.coordinateLon ?? ""}`);
    const route = clean([
      firstCenter?.direction,
      firstCenter?.speedKmH ? `${firstCenter.speedKmH} km/h` : "",
      forecastLocation && forecastLocation !== location ? `to ${forecastLocation}` : "",
    ].filter(Boolean).join(" "));
    const timing = clean(`${firstInfo?.dateTime ?? row.reportDateTime ?? ""}${lastInfo?.dateTime ? ` ~ ${lastInfo.dateTime}` : ""}`);
    const identity = number || name || `${String(row.reportDateTime ?? "").slice(0, 4)}-${slot}`;
    const url = number
      ? `${input.source.url.replace(/\/$/, "")}/cyclone_detail.html?id=${encodeURIComponent(number)}&lang=en`
      : `${input.source.url}?slot=${encodeURIComponent(slot)}`;
    return [item(title, url, {
      publishedAt: isoDate(String(row.reportDateTime ?? "")),
      eventKey: identity,
      eventType: "typhoon",
      region: location || null,
      details: { name, location, route, timing },
    })];
  }));
}

export function parseJmaQuake(input: CollectorParseInput): CollectedItem[] {
  const seenEvents = new Set<string>();
  return unique(jsonRows(input).flatMap((row) => {
    const japaneseTitle = clean(String(row.ttl ?? ""));
    if (japaneseTitle && !["震源・震度情報", "遠地地震に関する情報"].includes(japaneseTitle)) return [];
    const eventKey = clean(String(row.eid ?? row.ctt ?? ""));
    if (eventKey && seenEvents.has(eventKey)) return [];
    if (eventKey) seenEvents.add(eventKey);
    const legacyTitle = clean(String(row.title ?? row.headline ?? row.name ?? row.event ?? ""));
    const place = clean(String(row.en_anm ?? row.anm ?? ""));
    const magnitude = clean(String(row.mag ?? ""));
    const intensity = clean(String(row.maxi ?? ""));
    const title = place ? `${place}${magnitude ? ` — M${magnitude}` : ""}${intensity ? ` / intensity ${intensity}` : ""}` : legacyTitle;
    if (!title) return [];
    const eventId = clean(String(row.ctt ?? ""));
    const legacyHref = String(row.url ?? row.link ?? row.json ?? input.source.url);
    const url = eventId
      ? `${input.source.url.replace(/\/$/, "")}/quake_detail.html?eventID=${encodeURIComponent(eventId)}&lang=en`
      : absoluteUrl(legacyHref, input.source.url);
    const published = String(row.rdt ?? row.reportDateTime ?? row.datetime ?? row.publishedAt ?? row.date ?? "");
    const publishedAt = isoDate(published);
    return [item(title, url, {
      publishedAt,
      eventKey,
      eventType: "earthquake",
      region: place || null,
      details: { region: place, magnitude, intensity, time: publishedAt ?? clean(published) },
    })];
  })).slice(0, 50);
}

export function parseJmaWarning(input: CollectorParseInput): CollectedItem[] {
  const slots = slotPayloads(input);
  const reports = slots.find((slot) => slot.sourceUrl.includes("warning/map.json"))?.data;
  const areas = slots.find((slot) => slot.sourceUrl.includes("const/area.json"))?.data as JsonRecord | undefined;
  const officeMap = (areas?.offices ?? {}) as Record<string, JsonRecord>;
  const warningNames: Record<string, string> = {
    "02": "Heavy rain emergency warning", "03": "Storm emergency warning", "04": "Storm surge emergency warning", "05": "Heavy snow emergency warning", "06": "High waves emergency warning",
    "10": "Heavy rain warning", "11": "Flood warning", "12": "Storm warning", "13": "Snowstorm warning", "14": "Heavy snow warning", "15": "High waves warning", "16": "Storm surge warning",
    "20": "Heavy rain advisory", "21": "Flood advisory", "22": "Strong winds advisory", "23": "Snow advisory", "24": "Heavy snow advisory", "25": "High waves advisory", "26": "Storm surge advisory",
  };
  if (!Array.isArray(reports)) return [];
  return unique(reports.flatMap((report) => {
    if (!report || typeof report !== "object") return [];
    const row = report as JsonRecord;
    const reportDatetime = clean(String(row.reportDatetime ?? ""));
    const areaTypes = Array.isArray(row.areaTypes) ? row.areaTypes as JsonRecord[] : [];
    const offices = (areaTypes[0]?.areas ?? []) as JsonRecord[];
    return offices.flatMap((area) => {
      const code = clean(String(area.code ?? ""));
      const region = clean(String(officeMap[code]?.enName ?? officeMap[code]?.name ?? code));
      const warnings = Array.isArray(area.warnings) ? area.warnings as JsonRecord[] : [];
      return warnings.flatMap((warning) => {
        const warningCode = clean(String(warning.code ?? ""));
        const status = clean(String(warning.status ?? ""));
        if (!warningNames[warningCode] || /解除/.test(status)) return [];
        const warningName = warningNames[warningCode];
        return [item(`${region} · ${warningName}`, `${input.source.url}?area=${encodeURIComponent(code)}#${warningCode}`, {
          publishedAt: isoDate(reportDatetime), eventKey: warningCode, eventType: "weather", region,
          details: { region, warning: warningName, period: reportDatetime, impact: status },
        })];
      });
    });
  })).slice(0, 100);
}

export function parseJrEast(input: CollectorParseInput): CollectedItem[] {
  const slots = slotPayloads(input);
  const pages = slots.length
    ? slots.filter((slot): slot is typeof slot & { data: string } => typeof slot.data === "string")
    : [{ sourceUrl: input.payload.finalUrl, contentType: input.payload.contentType ?? "", data: input.payload.body }];
  const results = pages.flatMap((page) => {
    const $ = document(page.data);
    const entries: CollectedItem[] = [];
    $(".rosenBox").each((_, node) => {
      const row = $(node);
      const line = clean(row.find(".rosen_nameBox .name, .rosen_name .name, .rosen_name").first().text());
      row.find(".rosen_infoBox").each((infoIndex, infoNode) => {
        const info = $(infoNode);
        const status = clean(info.find(".statusIcon img").attr("alt") || info.find(".status p").last().text());
        if (!line || /normal operation/i.test(status)) return;
        const description = clean(info.find(".status_Text").text() || info.text());
        const section = clean(description.match(/\bBetween\s+(.+?)(?:\s+(?:Station|was|is|has)|\.|$)/i)?.[1]);
        const cause = clean(description.match(/\bdue to\s+(.+?)(?:\.| but |, and | at | on )/i)?.[1]);
        const issueHash = contentHash(`${line}|${status}|${section}|${cause}`).replace("fnv1a-", "");
        entries.push(item(`${line} · ${status}`, `${page.sourceUrl}#${encodeURIComponent(line)}-${issueHash}-${infoIndex}`, {
          contentHash: contentHash(description), eventKey: cause || status, eventType: "transport",
          region: page.sourceUrl.match(/\/e\/([^/.]+)\.aspx/i)?.[1] ?? null,
          details: { line, status, section, cause },
        }));
      });
    });
    return entries;
  });
  return unique(results);
}

export function parseJntoEvents(input: CollectorParseInput): CollectedItem[] {
  const $ = document(input.payload.body);
  const results: CollectedItem[] = [];
  $("a[href*='spot/']").each((_, anchor) => {
    const link = $(anchor);
    const rawText = clean(link.text());
    const href = link.attr("href") ?? "";
    const isEventCard = /^EVENT\b/i.test(rawText);
    if (!isEventCard) return;
    if (href.includes("spot/") && !/^EVENT\b|festival|event|matsuri|축제|행사|祭/iu.test(rawText)) return;
    const title = clean(link.find("h2, h3, h4, .title, [class*='title']").first().text() || rawText.replace(/^EVENT\s+(?:Festivals?\s*&\s*Events?|축제\s*&\s*행사|명소)\s*/i, ""));
    if (title.length < 4) return;
    const dates = eventDates(clean(link.closest("article, li, .c-card, [class*='slide'], div").text()));
    const spotId = href.match(/(?:^|\/)spot\/([^/?#]+)/i)?.[1];
    let url = absoluteUrl(href, input.payload.finalUrl);
    if (spotId) {
      const listingUrl = new URL(input.payload.finalUrl);
      const locale = listingUrl.pathname.split("/").filter(Boolean)[0] || "en";
      url = `${listingUrl.origin}/${locale}/spot/${encodeURIComponent(spotId)}/`;
    }
    results.push(item(title, url, { ...dates, eventType: "festival" }));
  });
  return unique(results).slice(0, 50);
}
