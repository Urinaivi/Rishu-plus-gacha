// レイヤー合成：ボディは64×96のまま、パーツは余白付きの広いキャンバス(132×136)に描く。
// 旧形式の64×96画像はボディ位置(BODY_X, BODY_Y)にそのまま置く。
"use client";
import { useState } from "react";
import { BODY_HEIGHT, BODY_WIDTH, BODY_X, BODY_Y, PART_HEIGHT, PART_WIDTH } from "@/lib/avatar/adjustment";
import { isGifSrc } from "@/lib/image";
import type { PartAdjustment } from "@/lib/gacha/engine";

// 画像の大きさで形式を判定する：64×96は旧形式（ボディ位置に置く）、それ以外は132×136のキャンバス全体。
// 読み込み前は隠しておき、キャッシュ済みでloadが来ない場合もref側で拾う。
function useLegacy() {
  const [legacy, setLegacy] = useState<boolean | null>(null);
  const check = (el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth) setLegacy(el.naturalWidth === BODY_WIDTH && el.naturalHeight === BODY_HEIGHT);
  };
  return { legacy, check, onLoad: (e: React.SyntheticEvent<HTMLImageElement>) => check(e.currentTarget) };
}

// 調整後のパーツはCSSで変形して描く（GIFのアニメを止めず、スマホでもcanvas・CORSに依存しない）。
// transformPartPixelsと同じ変換：基準点を原点に拡大縮小し、移動量だけずらす。
function CssLayer({ src, adjustment, width, height }: { src: string; adjustment?: PartAdjustment; width: number; height: number }) {
  const unit = width / PART_WIDTH;
  const { legacy, check, onLoad } = useLegacy();
  const base = legacy ? { left: BODY_X * unit, top: BODY_Y * unit, width: BODY_WIDTH * unit, height: BODY_HEIGHT * unit } : { left: 0, top: 0, width, height };
  const [ox, oy] = legacy ? [0, 0] : [BODY_X, BODY_Y]; // 基準点はボディ左上が原点。画像の左上からの位置に直す
  const style = adjustment ? {
    transformOrigin: `${(adjustment.anchorX + ox) * unit}px ${(adjustment.anchorY + oy) * unit}px`,
    transform: `translate(${adjustment.offsetX * unit}px, ${adjustment.offsetY * unit}px) scale(${adjustment.scaleX}, ${adjustment.scaleY})`,
  } : undefined;
  return (
    <span className="absolute inset-0 block overflow-hidden" style={{ width, height }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={check} src={src} alt="" className="pixel-img absolute object-contain" onLoad={onLoad}
        style={{ ...base, ...style, visibility: legacy === null ? "hidden" : "visible" }} />
    </span>
  );
}

function PartImage({ src, unit }: { src: string; unit: number }) {
  const { legacy, check, onLoad } = useLegacy();
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={check} src={src} alt="" className="pixel-img absolute" onLoad={onLoad}
      style={{ ...(legacy ? { left: BODY_X * unit, top: BODY_Y * unit, width: BODY_WIDTH * unit, height: BODY_HEIGHT * unit } : { left: 0, top: 0, width: PART_WIDTH * unit, height: PART_HEIGHT * unit }), visibility: legacy === null ? "hidden" : "visible" }} />
  );
}

/** layoutは従来どおり64×96基準の大きさ。パーツははみ出して描かれる。full=trueなら広いキャンバス全体を表示領域にする。 */
export function Avatar({ layers, adjustments, scale = 3, full = false }: { layers?: string[]; adjustments?: Record<string, PartAdjustment | undefined>; scale?: number; full?: boolean }) {
  const w = PART_WIDTH * scale, h = PART_HEIGHT * scale;
  const srcs = layers ?? ["/avatar/base_body.png"];
  return (
    <div className="relative" style={full ? { width: w, height: h } : { width: BODY_WIDTH * scale, height: BODY_HEIGHT * scale }}>
      <div className="pointer-events-none absolute" style={{ width: w, height: h, left: full ? 0 : -BODY_X * scale, top: full ? 0 : -BODY_Y * scale }}>
      {srcs.map((src, i) => {
        const adjustment = src === "/avatar/base_body.png" ? undefined : adjustments?.[src];
        const adjusted = !!adjustment && (adjustment.scaleX !== 1 || adjustment.scaleY !== 1 || adjustment.offsetX !== 0 || adjustment.offsetY !== 0);
        if (isGifSrc(src) || adjusted) return <CssLayer key={src + i} src={src} adjustment={adjusted ? adjustment : undefined} width={w} height={h} />;
        return <PartImage key={src + i} src={src} unit={scale} />;
      })}
      </div>
    </div>
  );
}
