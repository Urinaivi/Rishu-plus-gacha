import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const validUrl = (() => {
	try {
		const parsed = new URL(url ?? "");
		return (parsed.protocol === "https:" || parsed.protocol === "http:") && Boolean(parsed.host);
	} catch { return false; }
})();
export const supabaseConfigured = Boolean(validUrl && key?.trim());
let client: SupabaseClient | null = null;
export function sb(): SupabaseClient {
	if (!supabaseConfigured) throw new Error("Supabase environment variables are missing or invalid");
	return (client ??= createClient(url!.trim(), key!.trim()));
}
