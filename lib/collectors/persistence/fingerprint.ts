import type { CollectedItem } from "../types";

export type RadarItemStatus = "NEW" | "UPDATE" | "URGENT";

type ExistingRadarItem = {
  title: string;
  publishedAt: string | null;
  contentHash: string | null;
  eventStart: string | null;
  eventEnd: string | null;
};

function hash(value: string): string {
  let result = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 0x01000193);
  }
  return `fp-${(result >>> 0).toString(16).padStart(8, "0")}`;
}

export function fingerprintFor(item: CollectedItem): string {
  return item.contentHash ?? hash([
    item.title.normalize("NFKC").toLocaleLowerCase("en-US").trim(),
    item.publishedAt ?? "",
    item.eventStart ?? "",
    item.eventEnd ?? "",
  ].join("|"));
}

export function deduplicationKey(item: CollectedItem): { kind: "url" | "fingerprint"; value: string } {
  const url = item.url.trim();
  return url
    ? { kind: "url", value: url }
    : { kind: "fingerprint", value: fingerprintFor(item) };
}

export function isUrgent(category: string, title: string): boolean {
  if (category.toLocaleLowerCase("en-US") === "disaster") return true;
  if (category.toLocaleLowerCase("en-US") !== "weather") return false;
  return /emergency|evacuat|warning|alert|typhoon|cyclone|storm|경보|태풍|대피|긴급|警報|台風|颱風/i.test(title);
}

export function statusFor(options: { category: string; title: string; existing: boolean }): RadarItemStatus {
  if (isUrgent(options.category, options.title)) return "URGENT";
  return options.existing ? "UPDATE" : "NEW";
}

export function hasMeaningfulChange(existing: ExistingRadarItem, incoming: CollectedItem): boolean {
  return existing.title !== incoming.title
    || existing.publishedAt !== incoming.publishedAt
    || existing.contentHash !== incoming.contentHash
    || existing.eventStart !== incoming.eventStart
    || existing.eventEnd !== incoming.eventEnd;
}
