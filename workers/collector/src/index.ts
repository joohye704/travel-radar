/// <reference types="@cloudflare/workers-types" />

import { createClient } from "@supabase/supabase-js";
import { saveCollectionResult } from "../../../lib/collectors/persistence/database";
import { collectSource } from "../../../lib/collectors/sources/collector";
import { TRAVEL_RADAR_SOURCES } from "../../../lib/collectors/sources/registry";
import type { Database } from "../../../types/database";
import { translatePendingTopics } from "../../../lib/translation/topics";
import { dueSources, type SchedulableSource } from "./due";

type Env = {
  SUPABASE_URL: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  CWA_API_KEY?: string;
};

const sourceByDatabaseId = new Map(
  TRAVEL_RADAR_SOURCES.map((source) => [source.databaseId, source]),
);

export async function runDueSources(env: Env, now = new Date()) {
  const serverKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serverKey) throw new Error("Missing SUPABASE_SECRET_KEY Worker secret.");
  const client = createClient<Database>(env.SUPABASE_URL, serverKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client
    .from("travel_sources")
    .select("id,active,check_interval,last_checked_at,fail_count")
    .eq("active", true);
  if (error) throw new Error(`Failed to load due sources: ${error.message}`);

  const due = dueSources(data as SchedulableSource[], now);
  const results = await Promise.all(due.map(async (sourceState) => {
    const registered = sourceByDatabaseId.get(sourceState.id);
    if (!registered) return { sourceId: sourceState.id, skipped: true };
    const collected = await collectSource(
      registered.id,
      { variables: { CWA_API_KEY: env.CWA_API_KEY } },
      { failCount: sourceState.fail_count },
    );
    const saved = await saveCollectionResult(client, collected);
    return { sourceId: registered.id, ok: collected.ok, saved };
  }));

  const translations = await translatePendingTopics(client, { limit: 8 });

  return { checkedAt: now.toISOString(), due: due.length, results, translations };
}

export default {
  async scheduled(controller: ScheduledController, env: Env, context: ExecutionContext) {
    context.waitUntil(runDueSources(env, new Date(controller.scheduledTime)));
  },
} satisfies ExportedHandler<Env>;
