"use client";
import Link from "next/link";
import { useAuth } from "@/lib/supabase/auth";
const NAV = [["/", "ホーム", "🏠"], ["/gacha", "ガチャ", "/ui/gacha.png"], ["/dress", "着せ替え", "/ui/dress.png"], ["/dex", "図鑑", "/ui/dex.png"], ["/history", "履歴", "📜"]] as const;
const ADMIN = ["/admin", "管理", "/ui/admin.png"] as const;

export function Nav() {
  const { isAdmin } = useAuth();
  const items: readonly (readonly [string, string, string])[] = isAdmin ? [...NAV, ADMIN] : NAV;
  const guard = (e: React.MouseEvent) => {
    // 着せ替えで未保存の変更がある場合は確認
    if ((window as unknown as { __dressDirty?: boolean }).__dressDirty && !confirm("保存していない変更があります。移動しますか？")) e.preventDefault();
    else (window as unknown as { __dressDirty?: boolean }).__dressDirty = false;
  };
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t-2 border-rose bg-white/95 pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md justify-around md:max-w-2xl">
        {items.map(([href, label, icon]) => (
          <li key={href}><Link href={href} onClick={guard} className="flex min-h-14 min-w-14 flex-col items-center justify-center text-[11px] font-bold text-berry">{icon.startsWith("/") ? <img src={icon} alt="" aria-hidden="true" className="h-6 w-6 object-contain" /> : <span className="text-xl">{icon}</span>}{label}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
