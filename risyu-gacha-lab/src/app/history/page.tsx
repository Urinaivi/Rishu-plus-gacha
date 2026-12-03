"use client";
import { useGame } from "@/lib/demo/useGame";
import { useCatalog } from "@/lib/catalog";

export default function History() {
  const { state } = useGame();
  const { themes: THEMES, itemById } = useCatalog();
  if (!state) return <p className="p-8 text-center">読み込み中…</p>;
  return (
    <main className="space-y-3">
      <h1 className="text-xl font-bold">ガチャ履歴（直近100回）</h1>
      <p className="text-sm">天井カウント：{state.pity} / 100</p>
      {!state.history.length && <p className="card p-4 text-center text-sm">まだ履歴がありません</p>}
      <ul className="space-y-2">
        {state.history.map((h) => {
          const it = itemById.get(h.itemId);
          if (!it) return null;
          return (
            <li key={h.id} className="card flex items-center gap-3 p-3 text-sm">
              <span className={`r-${h.rarity} tile px-2 py-1 text-xs font-bold`} style={{ background: "var(--c)", color: "#fff" }}>{h.rarity}</span>
              <div className="flex-1">
                <div className="font-bold">{it.name}</div>
                <div className="text-xs opacity-70">{THEMES.find((t) => t.id === h.themeId)?.name}・{new Date(h.at).toLocaleString("ja-JP")}</div>
              </div>
              <div className="text-right text-xs">
                <div>{h.free ? "無料" : "通常"}</div>
                {h.guarantee !== "none" && <div className="text-berry">{h.guarantee === "pity" ? "天井確定" : "R以上確定枠"}</div>}
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
