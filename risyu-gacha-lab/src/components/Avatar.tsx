// レイヤー合成：ボディは64×96のまま、パーツは余白付きの広いキャンバス(132×136)に描く。
// 旧形式の64×96画像はボディ位置(BODY_X, BODY_Y)にそのまま置く。
"use client";
import { useEffect, useRef, useState } from "react";
import { transformPartPixels, BODY_HEIGHT, BODY_WIDTH, BODY_X, BODY_Y, PART_HEIGHT, PART_WIDTH } from "@/lib/avatar/adjustment";
import { isGifSrc } from "@/lib/image";
import type { PartAdjustment } from "@/lib/gacha/engine";

function AdjustedLayer({ src, adjustment, width, height }: { src: string; adjustment: PartAdjustment; width: number; height: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourcePixels = useRef<Uint8ClampedArray | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    sourcePixels.current = null;
    setReady(false);
    setError("");
    const image = new Image();
    let disposed = false;
    try {
      if (new URL(src, window.location.href).origin !== window.location.origin) image.crossOrigin = "anonymous";
    } catch { setError("画像URLが正しくありません"); return; }
    image.onload = () => {
      if (disposed) return;
      try {
        const source = document.createElement("canvas");
        source.width = PART_WIDTH; source.height = PART_HEIGHT;
        const sourceContext = source.getContext("2d", { willReadFrequently: true });
        if (!sourceContext) throw new Error("画像データを読み込めません");
        sourceContext.imageSmoothingEnabled = false;
        if (image.naturalWidth === BODY_WIDTH && image.naturalHeight === BODY_HEIGHT) sourceContext.drawImage(image, BODY_X, BODY_Y);
        else sourceContext.drawImage(image, 0, 0, PART_WIDTH, PART_HEIGHT);
        const pixels = sourceContext.getImageData(0, 0, PART_WIDTH, PART_HEIGHT);
        sourcePixels.current = new Uint8ClampedArray(pixels.data);
        const canvas = canvasRef.current;
        if (!canvas) throw new Error("調整プレビューを作成できません");
        canvas.width = PART_WIDTH; canvas.height = PART_HEIGHT;
        setReady(true);
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : "パーツを調整できません";
        setError(message);
      }
    };
    image.onerror = () => { if (!disposed) setError("パーツ画像を読み込めません"); };
    image.src = src;
    return () => { disposed = true; image.onload = null; image.onerror = null; };
  }, [src]);

  useEffect(() => {
    if (!ready || !sourcePixels.current) return;
    const context = canvasRef.current?.getContext("2d");
    if (!context) { setError("調整プレビューを作成できません"); return; }
    try {
      context.imageSmoothingEnabled = false;
      const pixels = context.createImageData(PART_WIDTH, PART_HEIGHT);
      pixels.data.set(transformPartPixels(sourcePixels.current, adjustment));
      context.putImageData(pixels, 0, 0);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "パーツを調整できません");
    }
  }, [adjustment, ready]);

  if (error) return (
    <span className="relative block" style={{ width, height }}>
      <img src={src} alt="" className="pixel-img absolute inset-0" style={{ width, height }} />
      <span role="img" aria-label={`パーツ調整エラー: ${error}`} title={error} className="absolute right-0 top-0 rounded bg-red-700 px-1 text-xs text-white">!</span>
    </span>
  );
  return <canvas ref={canvasRef} aria-hidden="true" className="pixel-img absolute inset-0" style={{ width, height }} />;
}

// GIFはcanvasに描くとアニメが止まるため、transformPartPixelsと同じ変換をCSSで行う。
function GifLayer({ src, adjustment, width, height }: { src: string; adjustment?: PartAdjustment; width: number; height: number }) {
  const unit = width / PART_WIDTH;
  const [legacy, setLegacy] = useState<boolean | null>(null); // 64×96の旧形式かどうかは読み込み後に分かる
  const style = adjustment ? {
    transformOrigin: `${(adjustment.anchorX + BODY_X) * unit}px ${(adjustment.anchorY + BODY_Y) * unit}px`,
    transform: `translate(${adjustment.offsetX * unit}px, ${adjustment.offsetY * unit}px) scale(${adjustment.scaleX}, ${adjustment.scaleY})`,
  } : undefined;
  return (
    <span className="absolute inset-0 block overflow-hidden" style={{ width, height }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="pixel-img absolute object-contain"
        onLoad={(e) => setLegacy(e.currentTarget.naturalWidth === BODY_WIDTH && e.currentTarget.naturalHeight === BODY_HEIGHT)}
        style={legacy ? { left: BODY_X * unit, top: BODY_Y * unit, width: BODY_WIDTH * unit, height: BODY_HEIGHT * unit, ...style, visibility: "visible" }
          : { left: 0, top: 0, width, height, ...style, visibility: legacy === null ? "hidden" : "visible" }} />
    </span>
  );
}

function PartImage({ src, unit }: { src: string; unit: number }) {
  const [legacy, setLegacy] = useState<boolean | null>(null);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="pixel-img absolute"
      onLoad={(e) => setLegacy(e.currentTarget.naturalWidth === BODY_WIDTH && e.currentTarget.naturalHeight === BODY_HEIGHT)}
      style={legacy ? { left: BODY_X * unit, top: BODY_Y * unit, width: BODY_WIDTH * unit, height: BODY_HEIGHT * unit }
        : { left: 0, top: 0, width: PART_WIDTH * unit, height: PART_HEIGHT * unit, visibility: legacy === null ? "hidden" : "visible" }} />
  );
}

/** layoutは従来どおり64×96基準の大きさ。パーツははみ出して描かれる。full=trueなら広いキャンバス全体を表示領域にする。 */
export function Avatar({ layers, adjustments, scale = 3, full = false }: { layers?: string[]; adjustments?: Record<string, PartAdjustment | undefined>; scale?: number; full?: boolean }) {
  const w = PART_WIDTH * scale, h = PART_HEIGHT * scale;
  const srcs = layers ?? ["/avatar/base_body.png"];
  return (
    <div className="relative" style={full ? { width: w, height: h } : { width: BODY_WIDTH * scale, height: BODY_HEIGHT * scale }}>
      <div className="absolute" style={{ width: w, height: h, left: full ? 0 : -BODY_X * scale, top: full ? 0 : -BODY_Y * scale }}>
      {srcs.map((src, i) => {
        const adjustment = src === "/avatar/base_body.png" ? undefined : adjustments?.[src];
        if (isGifSrc(src)) return <GifLayer key={src + i} src={src} adjustment={adjustment} width={w} height={h} />;
        if (adjustment && (adjustment.scaleX !== 1 || adjustment.scaleY !== 1 || adjustment.offsetX !== 0 || adjustment.offsetY !== 0)) {
          return <AdjustedLayer key={src + i} src={src} adjustment={adjustment} width={w} height={h} />;
        }
        return <PartImage key={src + i} src={src} unit={scale} />;
      })}
      </div>
    </div>
  );
}
