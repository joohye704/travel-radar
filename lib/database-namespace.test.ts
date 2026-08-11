import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("Travel Radar database namespace", () => {
  it("creates only travel-prefixed tables", () => {
    const migrations = [
      "supabase/migrations/20260811000000_initial_schema.sql",
      "supabase/migrations/20260811000001_topic_grouping.sql",
      "supabase/migrations/20260811000002_radar_item_persistence.sql",
    ].map(read).join("\n");

    expect(migrations).toContain("public.travel_sources");
    expect(migrations).toContain("public.travel_topics");
    expect(migrations).toContain("public.travel_radar_items");
    expect(migrations).not.toMatch(/public\.(?:sources|topics|radar_items)\b/);
  });

  it("uses travel-prefixed tables in every database query", () => {
    const queries = [
      "app/actions.ts",
      "app/sources/actions.ts",
      "lib/collectors/persistence/database.ts",
      "lib/feed/server.ts",
      "lib/sources/server.ts",
      "lib/topics/database.ts",
      "workers/collector/src/index.ts",
    ].map(read).join("\n");

    expect(queries).not.toMatch(/\.from\("(?:sources|topics|radar_items)"\)/);
    expect(queries).not.toMatch(/\.rpc\("(?:group_radar_item|save_radar_item)"/);
  });
});
