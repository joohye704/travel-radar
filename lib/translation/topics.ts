import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "../../types/database";

type TopicRow = {
  id: string;
  title_original: string | null;
  title: string;
  details: Json;
  translation_source_hash: string | null;
};

type TranslationOptions = {
  limit?: number;
  topicIds?: string[];
  fetcher?: typeof fetch;
};

const MARKER = (index: number) => `[[TR${index}]]`;

function stringDetails(value: Json): Record<string, string> {
  if (!value || Array.isArray(value) || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string" && Boolean(entry[1])),
  );
}

function koreanOnly(values: string[]): boolean {
  const text = values.join(" ");
  return /[가-힣]/.test(text) && !/[A-Za-z]{3,}/.test(text);
}

function decodeGoogleResponse(value: unknown): string {
  if (!Array.isArray(value) || !Array.isArray(value[0])) throw new Error("Unexpected translation response");
  return (value[0] as unknown[])
    .map((segment) => Array.isArray(segment) && typeof segment[0] === "string" ? segment[0] : "")
    .join("")
    .trim();
}

function unpackTranslation(translated: string, count: number): string[] {
  const values = Array.from({ length: count }, () => "");
  const pattern = /\[\[TR(\d+)\]\]\s*([\s\S]*?)(?=\s*\[\[TR\d+\]\]|$)/g;
  for (const match of translated.matchAll(pattern)) {
    const index = Number(match[1]);
    if (index < count) values[index] = match[2].trim();
  }
  if (values.some((value) => !value)) throw new Error("Translation field markers were not preserved");
  return values;
}

async function translateValues(values: string[], fetcher: typeof fetch): Promise<string[]> {
  const originals = values.map((value) => value.slice(0, 500));
  const q = originals.map((value, index) => `${MARKER(index)} ${value}`).join("\n");
  const body = new URLSearchParams({ client: "gtx", sl: "auto", tl: "ko", dt: "t", q });
  const response = await fetcher("https://translate.googleapis.com/translate_a/single", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body,
  });
  if (!response.ok) throw new Error(`Translation HTTP ${response.status}`);
  return unpackTranslation(decodeGoogleResponse(await response.json()), originals.length);
}

export async function translateTopicText(
  title: string,
  details: Record<string, string>,
  fetcher: typeof fetch = (url, init) => globalThis.fetch(url, init),
): Promise<{ title: string; details: Record<string, string> }> {
  const entries = Object.entries(details);
  const originals = [title, ...entries.map(([, value]) => value)].map((value) => value.slice(0, 500));
  if (koreanOnly(originals)) return { title, details };
  const translated = await translateValues(originals, fetcher);
  return {
    title: translated[0],
    details: Object.fromEntries(entries.map(([key], index) => [key, translated[index + 1]])),
  };
}

async function updateTranslation(
  client: SupabaseClient<Database>,
  row: TopicRow,
  translated: { title: string; details: Record<string, string> },
): Promise<void> {
  let updateQuery = client
    .from("travel_topics")
    .update({
      title_ko: translated.title,
      details_ko: translated.details,
      translation_status: "translated",
      translated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  updateQuery = row.translation_source_hash
    ? updateQuery.eq("translation_source_hash", row.translation_source_hash)
    : updateQuery.is("translation_source_hash", null);
  const { error } = await updateQuery;
  if (error) throw error;
}

async function markTranslationFailed(client: SupabaseClient<Database>, row: TopicRow): Promise<void> {
  let failureQuery = client
    .from("travel_topics")
    .update({ translation_status: "failed", translated_at: new Date().toISOString() })
    .eq("id", row.id);
  failureQuery = row.translation_source_hash
    ? failureQuery.eq("translation_source_hash", row.translation_source_hash)
    : failureQuery.is("translation_source_hash", null);
  await failureQuery;
}

async function translateOne(
  client: SupabaseClient<Database>,
  row: TopicRow,
  fetcher: typeof fetch,
): Promise<boolean> {
  const originalTitle = row.title_original || row.title;
  try {
    const translated = await translateTopicText(originalTitle, stringDetails(row.details), fetcher);
    await updateTranslation(client, row, translated);
    return true;
  } catch {
    await markTranslationFailed(client, row);
    return false;
  }
}

async function translateBatch(
  client: SupabaseClient<Database>,
  rows: TopicRow[],
  fetcher: typeof fetch,
): Promise<boolean[]> {
  const fields = rows.map((row) => {
    const details = stringDetails(row.details);
    return { row, details, entries: Object.entries(details), title: row.title_original || row.title };
  });
  const originals = fields.flatMap((field) => [field.title, ...field.entries.map(([, value]) => value)]);
  try {
    const translated = await translateValues(originals, fetcher);
    let offset = 0;
    for (const field of fields) {
      const title = translated[offset];
      const details = Object.fromEntries(field.entries.map(([key], index) => [key, translated[offset + index + 1]]));
      offset += field.entries.length + 1;
      await updateTranslation(client, field.row, { title, details });
    }
    return rows.map(() => true);
  } catch {
    await Promise.all(rows.map((row) => markTranslationFailed(client, row)));
    return rows.map(() => false);
  }
}

export async function translatePendingTopics(
  client: SupabaseClient<Database>,
  options: TranslationOptions = {},
): Promise<{ translated: number; failed: number }> {
  const limit = Math.max(0, Math.min(options.limit ?? 8, 50));
  if (!limit) return { translated: 0, failed: 0 };
  let query = client
    .from("travel_topics")
    .select("id,title,title_original,details,translation_source_hash")
    .eq("translation_status", "pending")
    .order("last_updated_at", { ascending: false })
    .limit(limit);
  if (options.topicIds?.length) query = query.in("id", options.topicIds);
  const { data, error } = await query;
  if (error) throw new Error(`Failed to load pending translations: ${error.message}`);
  const rows = data as TopicRow[];
  const fetcher = options.fetcher ?? ((url, init) => globalThis.fetch(url, init));
  const results: boolean[] = [];
  const remoteRows: TopicRow[] = [];
  for (const row of rows) {
    const values = [row.title_original || row.title, ...Object.values(stringDetails(row.details))];
    if (koreanOnly(values)) results.push(await translateOne(client, row, fetcher));
    else remoteRows.push(row);
  }
  const batches: TopicRow[][] = [];
  for (const row of remoteRows) {
    const size = [row.title_original || row.title, ...Object.values(stringDetails(row.details))]
      .reduce((total, value) => total + Math.min(value.length, 500) + 12, 0);
    const batch = batches.at(-1);
    const batchSize = batch?.reduce((total, entry) => total
      + [entry.title_original || entry.title, ...Object.values(stringDetails(entry.details))]
        .reduce((sum, value) => sum + Math.min(value.length, 500) + 12, 0), 0) ?? 0;
    if (!batch || batch.length >= 8 || batchSize + size > 3_500) batches.push([row]);
    else batch.push(row);
  }
  for (const batch of batches) results.push(...await translateBatch(client, batch, fetcher));
  return {
    translated: results.filter(Boolean).length,
    failed: results.filter((value) => !value).length,
  };
}
