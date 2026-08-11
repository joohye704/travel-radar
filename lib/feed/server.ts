import "server-only";

import { createServerClient } from "@/lib/supabase/server";
import { hasServerSupabaseEnvironment } from "@/lib/supabase/env";
import { aggregateTopicDetails } from "./details";
import { recentPublishedItems } from "./freshness";
import type { FeedItem, FeedTopic } from "./types";
import type { Json } from "@/types/database";

type FeedRow = {
  id: string;
  country: string;
  category: string;
  region: string | null;
  title: string;
  title_original: string | null;
  title_ko: string | null;
  event_type: string | null;
  details: Json;
  details_ko: Json;
  translation_status: string;
  item_count: number;
  last_updated_at: string;
  is_read: boolean;
  is_saved: boolean;
  is_ignored: boolean;
  items: Array<{
    id: string;
    title: string;
    url: string;
    published_at: string | null;
    detected_at: string;
    event_start: string | null;
    event_end: string | null;
    region: string | null;
    details: Json;
    status: string;
    source: { name: string };
  }>;
};

const statuses = new Set(["NEW", "UPDATE", "URGENT"]);

export async function loadLiveFeed(): Promise<{ topics: FeedTopic[]; connected: boolean }> {
  if (!hasServerSupabaseEnvironment()) {
    return { topics: [], connected: false };
  }

  const client = createServerClient();
  const { data, error } = await client
    .from("travel_topics")
    .select(`
      id,
      country,
      category,
      region,
      title,
      title_original,
      title_ko,
      event_type,
      details,
      details_ko,
      translation_status,
      item_count,
      last_updated_at,
      is_read,
      is_saved,
      is_ignored,
      items:travel_radar_items(
        id,
        title,
        url,
        published_at,
        detected_at,
        event_start,
        event_end,
        region,
        details,
        status,
        source:travel_sources!travel_radar_items_source_id_fkey(name)
      )
    `)
    .order("last_updated_at", { ascending: false });
  if (error) throw new Error(`Failed to load live feed: ${error.message}`);

  const rows = data as unknown as FeedRow[];
  const now = new Date();
  const topics = rows.flatMap((row): FeedTopic[] => {
    const sortedRows = recentPublishedItems(row.items, now);
    if (!sortedRows.length) return [];
    const items: FeedItem[] = sortedRows
      .map((entry) => ({
        id: entry.id,
        title: entry.title,
        url: entry.url,
        publishedAt: entry.published_at,
        detectedAt: entry.detected_at,
        status: statuses.has(entry.status) ? entry.status as FeedItem["status"] : "NEW",
        sourceName: entry.source.name,
      }));
    return [{
      id: row.id,
      country: row.country,
      category: row.category,
      region: row.region,
      title: row.title_ko || row.title_original || row.title,
      originalTitle: row.title_original || row.title,
      eventType: row.event_type || row.category,
      details: aggregateTopicDetails({
        category: row.category,
        eventType: row.event_type || row.category,
        topicDetails: row.details,
        translatedTopicDetails: row.details_ko,
        translationStatus: row.translation_status,
        items: sortedRows.map((entry) => ({
          region: entry.region,
          publishedAt: entry.published_at,
          detectedAt: entry.detected_at,
          eventStart: entry.event_start,
          eventEnd: entry.event_end,
          details: entry.details,
        })),
      }),
      translationStatus: row.translation_status,
      itemCount: items.length,
      lastUpdatedAt: sortedRows[0].published_at as string,
      isRead: row.is_read,
      isSaved: row.is_saved,
      isIgnored: row.is_ignored,
      status: items[0]?.status ?? "NEW",
      items,
    }];
  });
  return { topics, connected: true };
}
