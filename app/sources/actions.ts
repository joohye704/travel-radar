"use server";

import { revalidatePath } from "next/cache";
import { collectSource } from "@/lib/collectors/sources/collector";
import { TRAVEL_RADAR_SOURCES } from "@/lib/collectors/sources/registry";
import { saveCollectionResult } from "@/lib/collectors/persistence/server";
import { createServerClient } from "@/lib/supabase/server";
import type { RunSourceResponse } from "@/lib/sources/types";
import { translatePendingTopics } from "@/lib/translation/topics";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function runSourceNow(databaseId: string): Promise<RunSourceResponse> {
  if (!UUID_PATTERN.test(databaseId)) throw new Error("Invalid source id.");
  const source = TRAVEL_RADAR_SOURCES.find((candidate) => candidate.databaseId === databaseId);
  if (!source) throw new Error("Source is not registered.");

  const client = createServerClient();
  const { data: sourceState, error: stateError } = await client
    .from("travel_sources")
    .select("fail_count")
    .eq("id", databaseId)
    .single();
  if (stateError) throw new Error(`Failed to load source state: ${stateError.message}`);

  const result = await collectSource(
    source.id,
    {
      signal: AbortSignal.timeout(30_000),
      variables: { CWA_API_KEY: process.env.CWA_API_KEY },
    },
    { failCount: sourceState.fail_count },
  );
  const saved = await saveCollectionResult(client, result);
  await translatePendingTopics(client, { limit: 3 });
  revalidatePath("/sources");
  if (result.ok && (saved.inserted > 0 || saved.updated > 0)) revalidatePath("/");

  return {
    ok: result.ok,
    message: result.ok
      ? `${result.items.length}건 확인 · 신규 ${saved.inserted}건 · 업데이트 ${saved.updated}건`
      : result.error,
    inserted: saved.inserted,
    updated: saved.updated,
  };
}
