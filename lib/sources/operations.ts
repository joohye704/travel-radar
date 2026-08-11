import type { OperationalSource, SourceSummary } from "./types";

export type SourceDatabaseRow = {
  id: string;
  name: string;
  country: string;
  category: string;
  url: string;
  collector_type: string;
  check_interval: number;
  priority: string;
  active: boolean;
  fail_count: number;
  last_error: string | null;
  last_checked_at: string | null;
  last_success_at: string | null;
};

export function sourceStatus(source: Pick<SourceDatabaseRow, "fail_count" | "last_error">): "healthy" | "error" {
  return source.fail_count > 0 || Boolean(source.last_error) ? "error" : "healthy";
}

export function nextScheduledAt(
  lastCheckedAt: string | null,
  checkInterval: number,
  active: boolean,
): string | null {
  if (!active || !lastCheckedAt) return null;
  const checked = new Date(lastCheckedAt);
  if (Number.isNaN(checked.getTime())) return null;
  return new Date(checked.getTime() + checkInterval * 60_000).toISOString();
}

export function toOperationalSource(row: SourceDatabaseRow, collectorId: string): OperationalSource {
  return {
    id: row.id,
    collectorId,
    name: row.name,
    country: row.country,
    category: row.category,
    url: row.url,
    collectorType: row.collector_type,
    checkInterval: row.check_interval,
    priority: row.priority,
    active: row.active,
    failCount: row.fail_count,
    lastError: row.last_error,
    lastCheckedAt: row.last_checked_at,
    lastSuccessAt: row.last_success_at,
    nextCheckAt: nextScheduledAt(row.last_checked_at, row.check_interval, row.active),
    status: sourceStatus(row),
  };
}

export function summarizeSources(
  sources: readonly OperationalSource[],
  recentDetectedAt: string | null,
): SourceSummary {
  let healthy = 0;
  let error = 0;
  for (const source of sources) {
    if (source.status === "healthy") healthy += 1;
    else error += 1;
  }
  return { total: sources.length, healthy, error, recentDetectedAt };
}
