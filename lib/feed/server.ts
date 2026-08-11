import "server-only";

import { createServerClient } from "@/lib/supabase/server";
import { hasServerSupabaseEnvironment } from "@/lib/supabase/env";
import type { FeedItem, FeedTopic } from "./types";

type FeedRow = {
  id: string;
  country: string;
  category: string;
  region: string | null;
  title: string;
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
        status,
        source:travel_sources!travel_radar_items_source_id_fkey(name)
      )
    `)
    .order("last_updated_at", { ascending: false });
  if (error) throw new Error(`Failed to load live feed: ${error.message}`);

  const rows = data as unknown as FeedRow[];
  const topics = rows.map((row): FeedTopic => {
    const items: FeedItem[] = row.items
      .map((entry) => ({
        id: entry.id,
        title: entry.title,
        url: entry.url,
        publishedAt: entry.published_at,
        detectedAt: entry.detected_at,
        status: statuses.has(entry.status) ? entry.status as FeedItem["status"] : "NEW",
        sourceName: entry.source.name,
      }))
      .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
    return {
      id: row.id,
      country: row.country,
      category: row.category,
      region: row.region,
      title: row.title,
      itemCount: row.item_count,
      lastUpdatedAt: row.last_updated_at,
      isRead: row.is_read,
      isSaved: row.is_saved,
      isIgnored: row.is_ignored,
      status: items[0]?.status ?? "NEW",
      items,
    };
  });
  return { topics, connected: true };
}
