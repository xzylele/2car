import { createBrowserClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "./env";

// Supabase client for Client Components ("use client").
export function createClient() {
  return createBrowserClient(supabaseUrl!, supabaseAnonKey!);
}
