import { PITY_LIMIT } from "@/lib/gacha/engine";

/** 天井ゲージ。compactは画面右上に置く小さな表示、通常はモーダル内の大きな表示。 */
export function PityGauge({ pity, compact = false }: { pity: number; compact?: boolean }) {
  const pct = Math.min(100, (pity / PITY_LIMIT) * 100);
  return (
    <div className={compact ? "w-24" : "w-full"}>
      <div className={`flex items-center justify-between font-bold text-berry ${compact ? "text-[10px]" : "text-sm"}`}>
        <span>天井</span><span className="tabular-nums">{pity} / {PITY_LIMIT}</span>
      </div>
      <div role="progressbar" aria-label="天井ゲージ" aria-valuemin={0} aria-valuemax={PITY_LIMIT} aria-valuenow={pity}
        className={`overflow-hidden rounded-full bg-petal ${compact ? "mt-0.5 h-2" : "mt-1 h-3"}`}>
        <div className="h-full rounded-full bg-berry transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      {!compact && <p className="mt-1 text-xs opacity-70">あと{PITY_LIMIT - pity}回でSSR以上が確定（全ガチャ共通）</p>}
    </div>
  );
}
