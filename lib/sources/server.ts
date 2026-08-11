import "server-only";

import { sourceById, TRAVEL_RADAR_SOURCES } from "@/lib/collectors/sources/registry";
import { createServerClient } from "@/lib/supabase/server";
import { hasServerSupabaseEnvironment } from "@/lib/supabase/env";
import { summarizeSources, toOperationalSource, type SourceDatabaseRow } from "./operations";
import type { OperationalSource, SourceSummary } from "./types";

const collectorIdByDatabaseId = new Map(
  TRAVEL_RADAR_SOURCES.map((source) => [source.databaseId, source.id]),
);

export async function loadSourceOperations(): Promise<{
  sources: OperationalSource[];
  summary: SourceSummary;
  connected: boolean;
}> {
  if (!hasServerSupabaseEnvironment()) {
    return { sources: [], summary: summarizeSources([], null), connected: false };
  }

  const client = createServerClient();
  const [sourcesResult, latestItemResult] = await Promise.all([
    client
      .from("travel_sources")
      .select("id,name,country,category,url,collector_type,check_interval,priority,active,fail_count,last_error,last_checked_at,last_success_at")
      .order("country")
      .order("name"),
    client
      .from("travel_radar_items")
      .select("detected_at")
      .order("detected_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (sourcesResult.error) throw new Error(`Failed to load sources: ${sourcesResult.error.message}`);
  if (latestItemResult.error) throw new Error(`Failed to load latest detection: ${latestItemResult.error.message}`);

  const sources = (sourcesResult.data as SourceDatabaseRow[]).flatMap((row) => {
    const collectorId = collectorIdByDatabaseId.get(row.id);
    if (!collectorId || !sourceById.has(collectorId)) return [];
    return [toOperationalSource(row, collectorId)];
  });
  const recentDetectedAt = latestItemResult.data?.detected_at ?? null;
  return { sources, summary: summarizeSources(sources, recentDetectedAt), connected: true };
}
