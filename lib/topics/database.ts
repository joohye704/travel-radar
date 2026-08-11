import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database";
import { buildTopicCandidate } from "./grouping";
import type { TopicGroupingItem, TopicGroupingResult } from "./types";

type ItemWithSource = {
  id: string;
  title: string;
  published_at: string | null;
  detected_at: string;
  event_start: string | null;
  event_end: string | null;
  display_title: string | null;
  event_key: string | null;
  event_type: string | null;
  region: string | null;
  details: Record<string, string>;
  topic_id: string | null;
  source: { country: string; category: string };
};

export async function groupRadarItem(
  client: SupabaseClient<Database>,
  radarItemId: string,
  options: { region?: string | null } = {},
): Promise<TopicGroupingResult> {
  const { data, error } = await client
    .from("travel_radar_items")
    .select(`
      id,
      title,
      published_at,
      detected_at,
      event_start,
      event_end,
      display_title,
      event_key,
      event_type,
      region,
      details,
      topic_id,
      source:travel_sources!travel_radar_items_source_id_fkey(country, category)
    `)
    .eq("id", radarItemId)
    .single();

  if (error) throw new Error(`Failed to load radar item: ${error.message}`);
  const row = data as unknown as ItemWithSource;

  const groupingItem: TopicGroupingItem = {
    id: row.id,
    title: row.title,
    country: row.source.country,
    category: row.source.category,
    region: options.region ?? row.region,
    publishedAt: row.published_at,
    detectedAt: row.detected_at,
    eventStart: row.event_start,
    eventEnd: row.event_end,
    displayTitle: row.display_title,
    eventKey: row.event_key,
    eventType: row.event_type,
    details: row.details,
  };
  const topic = buildTopicCandidate(groupingItem);
  const { data: grouped, error: groupError } = await client.rpc("travel_group_radar_item_v02", {
    p_item_id: row.id,
    p_topic_key: topic.topicKey,
    p_country: topic.country,
    p_category: topic.category,
    p_region: topic.region === "global" ? null : topic.region,
    p_title: topic.title,
    p_detected_at: topic.lastUpdatedAt,
    p_event_key: topic.eventKey,
    p_event_type: topic.eventType,
    p_details: topic.details,
  });

  if (groupError) throw new Error(`Failed to group radar item: ${groupError.message}`);
  const result = grouped[0];
  if (!result) throw new Error("Topic grouping returned no result.");

  return { topicId: result.topic_id, topicKey: topic.topicKey, created: result.created };
}
