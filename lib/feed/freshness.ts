export const LIVE_FEED_WINDOW_MS = 48 * 60 * 60 * 1000;

export function isPublishedWithinLiveWindow(publishedAt: string | null, now: Date): boolean {
  if (!publishedAt) return false;
  const publishedTime = Date.parse(publishedAt);
  if (!Number.isFinite(publishedTime)) return false;
  return publishedTime >= now.getTime() - LIVE_FEED_WINDOW_MS && publishedTime <= now.getTime();
}

export function recentPublishedItems<T extends { published_at: string | null }>(items: readonly T[], now: Date): T[] {
  return items
    .filter((item) => isPublishedWithinLiveWindow(item.published_at, now))
    .sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
}
