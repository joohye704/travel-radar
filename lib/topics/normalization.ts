const STATUS_WORDS = new Set([
  "advisory",
  "alert",
  "announcement",
  "breaking",
  "bulletin",
  "cancelled",
  "closed",
  "closure",
  "delayed",
  "information",
  "latest",
  "news",
  "notice",
  "official",
  "reopened",
  "status",
  "suspended",
  "update",
  "updated",
  "warning",
  "경보",
  "공지",
  "속보",
  "안내",
  "업데이트",
  "주의보",
]);

export function normalizeTitle(title: string): string {
  return title
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b(?:19|20)\d{2}[./-]\d{1,2}(?:[./-]\d{1,2})?\b/g, " ")
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeEntity(title: string): string {
  const tokens = normalizeTitle(title)
    .split(" ")
    .filter((token) => token && !STATUS_WORDS.has(token));

  return tokens.join("-") || "unknown";
}

export function normalizeRegion(region: string | null | undefined): string {
  const normalized = normalizeTitle(region ?? "").replace(/\s+/g, "-");
  return normalized || "global";
}
