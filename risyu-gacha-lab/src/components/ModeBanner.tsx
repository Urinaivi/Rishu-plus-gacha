import { supabaseConfigured } from "@/lib/supabase/client";
export function ModeBanner() {
  if (supabaseConfigured) return null;
  return <div className="mb-3 rounded-full bg-petal px-3 py-1 text-center text-xs text-berry">デモモード：データはこの端末のブラウザにだけ保存されます（二人で共有されません）</div>;
}
