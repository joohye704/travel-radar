import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../types/database";
import { groupRadarItem } from "../../topics/database";
import { sourceById } from "../sources/registry";
import type { CollectionResult } from "../types";
import { fingerprintFor, isUrgent } from "./fingerprint";

export type CollectionPersistenceSummary = {
  inserted: number;
  updated: number;
  unchanged: number;
  urgent: number;
};

const emptySummary = (): CollectionPersistenceSummary => ({ inserted: 0, updated: 0, unchanged: 0, urgent: 0 });

export async function saveCollectionResult(
  client: SupabaseClient<Database>,
  result: CollectionResult,
): Promise<CollectionPersistenceSummary> {
  const source = sourceById.get(result.sourceId);
  if (!source) throw new Error(`Unknown source: ${result.sourceId}`);

  const { error: sourceError } = await client
    .from("travel_sources")
    .update({
      last_checked_at: result.sourceUpdate.lastCheckedAt,
      last_success_at: result.sourceUpdate.lastSuccessAt,
      fail_count: result.sourceUpdate.failCount,
      last_error: result.sourceUpdate.lastError,
    })
    .eq("id", source.databaseId);
  if (sourceError) throw new Error(`Failed to update source state: ${sourceError.message}`);
  if (!result.ok) return emptySummary();

  const summary = emptySummary();
  for (const collected of result.items) {
    const urgent = isUrgent(source.category, collected.title);
    const { data, error } = await client.rpc("travel_save_radar_item_v02", {
      p_source_id: source.databaseId,
      p_title: collected.title,
      p_display_title: collected.displayTitle,
      p_url: collected.url,
      p_published_at: collected.publishedAt,
      p_content_hash: collected.contentHash,
      p_event_start: collected.eventStart,
      p_event_end: collected.eventEnd,
      p_event_key: collected.eventKey,
      p_event_type: collected.eventType,
      p_region: collected.region,
      p_details: collected.details,
      p_fingerprint: fingerprintFor(collected),
      p_urgent: urgent,
    });
    if (error) throw new Error(`Failed to save radar item: ${error.message}`);
    const saved = data[0];
    if (!saved) throw new Error("Radar item save returned no result.");

    if (saved.inserted) summary.inserted += 1;
    else if (saved.changed) summary.updated += 1;
    else summary.unchanged += 1;
    if (saved.item_status === "URGENT") summary.urgent += 1;

    if (saved.inserted || saved.changed) await groupRadarItem(client, saved.item_id);
  }
  return summary;
}
