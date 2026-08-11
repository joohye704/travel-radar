"use client";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import { getSupabasePublicKey, getSupabaseUrl } from "./env";

let browserClient: ReturnType<typeof createClient<Database>> | undefined;

export function createBrowserClient() {
  const url = getSupabaseUrl();
  const anonKey = getSupabasePublicKey();

  if (!url || !anonKey) {
    throw new Error("Missing public Supabase environment variables.");
  }

  browserClient ??= createClient<Database>(url, anonKey);

  return browserClient;
}
