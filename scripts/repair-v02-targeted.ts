import envPackage from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { collectSource } from "../lib/collectors/sources/collector.ts";
import { saveCollectionResult } from "../lib/collectors/persistence/database.ts";
import { sourceById } from "../lib/collectors/sources/registry.ts";
import { groupRadarItem } from "../lib/topics/database.ts";
import type { Database } from "../types/database.ts";

const { loadEnvConfig } = envPackage;
loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Missing Supabase server environment");

const client = createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
const jntoSourceId: string = sourceById.get("jp-jnto-events")?.databaseId
  ?? (() => { throw new Error("Missing JNTO source registration"); })();

async function earthquakeTopicCount() {
  const { count, error } = await client
    .from("travel_topics")
    .select("*", { count: "exact", head: true })
    .eq("event_type", "earthquake");
  if (error) throw error;
  return count ?? 0;
}

async function regroupEarthquakes() {
  const beforeTopics = await earthquakeTopicCount();
  const { data, error } = await client
    .from("travel_radar_items")
    .select("id")
    .eq("event_type", "earthquake")
    .order("detected_at", { ascending: true });
  if (error) throw error;
  for (const row of data) await groupRadarItem(client, row.id);
  return { items: data.length, beforeTopics, afterTopics: await earthquakeTopicCount() };
}

async function removeJntoFalsePositives() {
  const { data, error } = await client
    .from("travel_radar_items")
    .select("id,topic_id,title,url")
    .eq("source_id", jntoSourceId);
  if (error) throw error;
  const stale = data.filter((row) => /^(?:SPOT|MAJOR|ACTIVITY)\b/i.test(row.title) && /\/spot\//i.test(row.url));
  if (!stale.length) return 0;

  const { error: deleteError } = await client.from("travel_radar_items").delete().in("id", stale.map((row) => row.id));
  if (deleteError) throw deleteError;
  for (const topicId of new Set(stale.map((row) => row.topic_id).filter((value): value is string => Boolean(value)))) {
    const { count, error: countError } = await client
      .from("travel_radar_items")
      .select("*", { count: "exact", head: true })
      .eq("topic_id", topicId);
    if (countError) throw countError;
    if ((count ?? 0) === 0) {
      const { error: topicError } = await client.from("travel_topics").delete().eq("id", topicId);
      if (topicError) throw topicError;
    } else {
      const { error: topicError } = await client.from("travel_topics").update({ item_count: count ?? 0 }).eq("id", topicId);
      if (topicError) throw topicError;
    }
  }
  return stale.length;
}

async function collectJntoEvents() {
  const result = await collectSource("jp-jnto-events");
  if (!result.ok) throw new Error(result.error);
  const persistence = await saveCollectionResult(client, result);
  const { data, error } = await client
    .from("travel_radar_items")
    .select("title,url,event_start,event_end,region,details")
    .eq("source_id", jntoSourceId)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  const sample = data.find((row) => {
    const details = row.details && typeof row.details === "object" && !Array.isArray(row.details)
      ? row.details as Record<string, unknown>
      : {};
    return !/^(?:SPOT|MAJOR|ACTIVITY)\b/i.test(row.title)
      && Boolean(row.region)
      && Boolean(details.period)
      && Boolean(details.description);
  });
  return { collected: result.items.length, persistence, sample: sample ?? null };
}

export async function repairV02Targeted() {
  const earthquake = await regroupEarthquakes();
  const removedJntoItems = await removeJntoFalsePositives();
  const jnto = await collectJntoEvents();
  return { earthquake, removedJntoItems, jnto };
}
