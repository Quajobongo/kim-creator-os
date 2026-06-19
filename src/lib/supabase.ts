import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase = url && publishableKey ? createClient(url, publishableKey) : null;

export async function saveAnalysis(sourceLabel: string, sourceText: string, result: unknown) {
  if (!supabase) return { saved: false as const, reason: "Supabase is not configured" };
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { saved: false as const, reason: "Sign in required" };
  const { data, error } = await supabase
    .from("analyses")
    .insert({ user_id: userData.user.id, source_label: sourceLabel, source_text: sourceText, result })
    .select("id")
    .single();
  if (error) throw error;
  return { saved: true as const, id: data.id };
}
