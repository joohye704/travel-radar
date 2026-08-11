import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import { getSupabaseServerKey, getSupabaseUrl } from "./env";

export function createServerClient() {
  const url = getSupabaseUrl();
  const serverKey = getSupabaseServerKey();

  if (!url || !serverKey) {
    throw new Error("Missing server Supabase environment variables.");
  }

  return createClient<Database>(url, serverKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
