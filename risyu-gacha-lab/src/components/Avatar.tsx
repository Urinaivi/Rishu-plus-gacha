// レイヤー合成：ボディの64×96座標は固定し、パーツのみ描画領域を最近傍変換する。
"use client";
import { useEffect, useRef, useState } from "react";
import { transformPartPixels, PART_HEIGHT, PART_WIDTH } from "@/lib/avatar/adjustment";
import type { PartAdjustment } from "@/lib/gacha/engine";

function AdjustedLayer({ src, adjustment, width, height }: { src: string; adjustment: PartAdjustment; width: number; height: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !context) { setError("調整プレビューを作成できません"); return; }
    const image = new Image();
    try {
      if (new URL(src, window.location.href).origin !== window.location.origin) image.crossOrigin = "anonymous";
    } catch { setError("画像URLが正しくありません"); return; }
    image.onload = () => {
      try {
        if (image.naturalWidth !== PART_WIDTH || image.naturalHeight !== PART_HEIGHT) throw new Error("画像サイズが64×96ではありません");
        const source = document.createElement("canvas");
        source.width = PART_WIDTH; source.height = PART_HEIGHT;
        const sourceContext = source.getContext("2d", { willReadFrequently: true });
        if (!sourceContext) throw new Error("画像データを読み込めません");
        sourceContext.drawImage(image, 0, 0);
        const pixels = sourceContext.getImageData(0, 0, PART_WIDTH, PART_HEIGHT);
        pixels.data.set(transformPartPixels(pixels.data, adjustment));
        canvas.width = PART_WIDTH; canvas.height = PART_HEIGHT;
        context.imageSmoothingEnabled = false;
        context.putImageData(pixels, 0, 0);
        setError("");
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : "パーツを調整できません";
        setError(message);
      }
    };
    image.onerror = () => setError("パーツ画像を読み込めません");
    image.src = src;
  }, [src, adjustment, width, height]);

  if (error) return (
    <span className="relative block" style={{ width, height }}>
      <img src={src} alt="" className="pixel-img absolute inset-0" style={{ width, height }} />
      <span role="img" aria-label={`パーツ調整エラー: ${error}`} title={error} className="absolute right-0 top-0 rounded bg-red-700 px-1 text-xs text-white">!</span>
    </span>
  );
  return <canvas ref={canvasRef} aria-hidden="true" className="pixel-img absolute inset-0" style={{ width, height }} />;
}

export function Avatar({ layers, adjustments, scale = 3 }: { layers?: string[]; adjustments?: Record<string, PartAdjustment | undefined>; scale?: number }) {
  const w = 64 * scale, h = 96 * scale;
  const srcs = layers ?? ["/avatar/base_body.png"];
  return (
    <div className="relative" style={{ width: w, height: h }}>
      {srcs.map((src, i) => {
        const adjustment = src === "/avatar/base_body.png" ? undefined : adjustments?.[src];
        if (adjustment && (adjustment.scaleX !== 1 || adjustment.scaleY !== 1 || adjustment.offsetX !== 0 || adjustment.offsetY !== 0)) {
          return <AdjustedLayer key={src + i} src={src} adjustment={adjustment} width={w} height={h} />;
        }
        return <img key={src + i} src={src} alt="" className="pixel-img absolute inset-0" style={{ width: w, height: h }} />;
      })}
    </div>
  );
}
