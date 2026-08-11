"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type TopicStateAction = "read" | "saved" | "ignored";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function updateTopicState(topicId: string, action: TopicStateAction, value: boolean) {
  if (!UUID_PATTERN.test(topicId)) throw new Error("Invalid topic id.");

  const update: Database["public"]["Tables"]["travel_topics"]["Update"] = action === "read"
    ? { is_read: value }
    : action === "saved"
      ? { is_saved: value }
      : { is_ignored: value };
  const client = createServerClient();
  const { error } = await client
    .from("travel_topics")
    .update(update)
    .eq("id", topicId);
  if (error) throw new Error(`Failed to update topic state: ${error.message}`);
  revalidatePath("/");
}
