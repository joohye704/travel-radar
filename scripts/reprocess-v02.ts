import envPackage from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { structureEvent } from "../lib/events/structure.ts";
import { groupRadarItem } from "../lib/topics/database.ts";
import { translatePendingTopics } from "../lib/translation/topics.ts";
import { TRAVEL_RADAR_SOURCES } from "../lib/collectors/sources/registry.ts";
import type { CollectedItem } from "../lib/collectors/types.ts";
import type { Database } from "../types/database.ts";

const { loadEnvConfig } = envPackage;
loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Missing Supabase server environment");

const client = createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
const sourceByDatabaseId = new Map(TRAVEL_RADAR_SOURCES.map((source) => [source.databaseId, source]));

type ReprocessRow = {
  id: string;
  source_id: string;
  title: string;
  url: string;
  published_at: string | null;
  detected_at: string;
  content_hash: string | null;
  event_start: string | null;
  event_end: string | null;
  display_title: string | null;
  event_key: string | null;
  event_type: string | null;
  region: string | null;
  details: unknown;
};

function officialEventKey(row: ReprocessRow, category: string): string {
  if (category === "disaster") {
    try {
      const parsed = new URL(row.url);
      return parsed.searchParams.get("eventID") ?? parsed.pathname.match(/details\/([^/]+)/i)?.[1] ?? "";
    } catch {
      return "";
    }
  }
  return "";
}

function validEventDate(value: string | null): string | null {
  if (!value) return null;
  const year = Number(value.slice(0, 4));
  return year >= 2025 && year <= 2035 ? value : null;
}

async function countTopics(): Promise<number> {
  const { count, error } = await client.from("travel_topics").select("*", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}

async function loadItems(): Promise<ReprocessRow[]> {
  const rows: ReprocessRow[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await client
      .from("travel_radar_items")
      .select("id,source_id,title,url,published_at,detected_at,content_hash,event_start,event_end,display_title,event_key,event_type,region,details")
      .order("detected_at", { ascending: true })
      .range(from, from + 499);
    if (error) throw error;
    rows.push(...data as ReprocessRow[]);
    if (data.length < 500) return rows;
  }
}

export async function reprocessV02() {
  const beforeTopics = await countTopics();
  const rows = await loadItems();
  let processed = 0;
  for (const row of rows) {
    const source = sourceByDatabaseId.get(row.source_id);
    if (!source) continue;
    const existingDetails = row.details && typeof row.details === "object" && !Array.isArray(row.details)
      ? Object.fromEntries(Object.entries(row.details).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
      : {};
    const base: CollectedItem = {
      title: row.title,
      displayTitle: row.display_title || row.title,
      url: row.url,
      publishedAt: row.published_at,
      contentHash: row.content_hash,
      eventStart: row.event_start,
      eventEnd: row.event_end,
      eventKey: row.event_key || officialEventKey(row, source.category),
      eventType: row.event_type || "",
      region: row.region,
      details: existingDetails,
    };
    const metadata = row.event_key && row.event_type && Object.keys(existingDetails).length
      ? {
          displayTitle: row.display_title || row.title,
          eventKey: row.event_key,
          eventType: row.event_type,
          region: row.region,
          details: existingDetails,
        }
      : structureEvent(source, base);
    const { error } = await client
      .from("travel_radar_items")
      .update({
        display_title: metadata.displayTitle,
        event_key: metadata.eventKey,
        event_type: metadata.eventType,
        region: metadata.region,
        details: metadata.details,
        event_start: validEventDate(row.event_start),
        event_end: validEventDate(row.event_end),
      })
      .eq("id", row.id);
    if (error) throw error;
    await groupRadarItem(client, row.id);
    processed += 1;
  }

  let translated = 0;
  let failed = 0;
  for (let batch = 0; batch < 10; batch += 1) {
    const result = await translatePendingTopics(client, { limit: 50 });
    translated += result.translated;
    failed += result.failed;
    if (result.translated + result.failed === 0) break;
  }
  return { processed, beforeTopics, afterTopics: await countTopics(), translated, translationFailed: failed };
}
