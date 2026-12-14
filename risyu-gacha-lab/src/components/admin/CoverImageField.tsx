"use client";
import { useEffect, useState } from "react";
import { cropRgba, maxAspectRect, type Rect, type Rgba } from "@/lib/crop";
import { fileToRgba, rgbaToDataUrl } from "@/lib/spriteBrowser";
import { CropEditor } from "./CropEditor";

const ASPECT = 16 / 9;
const MAX_W = 1280;

/** RGBAを切り取って16:9のJPEGにする。透明部分は白で埋める。 */
async function toCoverBlob(img: Rgba, rect: Rect): Promise<Blob> {
  const part = cropRgba(img, rect);
  const src = document.createElement("canvas"); src.width = part.width; src.height = part.height;
  src.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(part.data), part.width, part.height), 0, 0);
  const w = Math.min(MAX_W, part.width), h = Math.round(w / ASPECT);
  const out = document.createElement("canvas"); out.width = w; out.height = h;
  const g = out.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, w, h);
  return new Promise((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error("変換に失敗"))), "image/jpeg", 0.9));
}

/** ガチャの表紙画像。選んだ画像を16:9で切り取れる。既存の画像も読み込み直して、そのまま切り取りを続けられる。 */
export function CoverImageField({ currentUrl, onBlob }: { currentUrl?: string; onBlob: (blob: Blob | null) => void }) {
  const [source, setSource] = useState<(Rgba & { url: string }) | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [preview, setPreview] = useState<string | null>(null); // 切り取り後のプレビュー（未変更なら既存画像を出す）
  const [cropping, setCropping] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { // 既存の画像を読み込んで、切り取りを続けられるようにする
    if (!currentUrl) return;
    let live = true;
    (async () => {
      try {
        const img = await fileToRgba(await (await fetch(currentUrl)).blob());
        if (live) setSource({ ...img, url: rgbaToDataUrl(img) });
      } catch { /* 読み込めなくても、既存画像はそのまま使える */ }
    })();
    return () => { live = false; };
  }, [currentUrl]);

  const build = async (img: Rgba & { url: string }, r: Rect) => {
    try {
      const blob = await toCoverBlob(img, r);
      setRect(r); setPreview(URL.createObjectURL(blob)); onBlob(blob); setError("");
    } catch { setError("画像を処理できませんでした"); }
  };
  const pick = async (file: File | null) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return setError("PNG/JPEG/WebPの画像を選んでください");
    try {
      const img = await fileToRgba(file);
      const next = { ...img, url: rgbaToDataUrl(img) };
      setSource(next); await build(next, maxAspectRect(img.width, img.height, ASPECT));
    } catch { setError("画像を読み込めませんでした。別の画像で試してください"); }
  };
  const shown = preview ?? currentUrl;
  return (
    <div className="space-y-2 text-xs">
      <label className="block">メイン画像（任意）。表示は常に16:9なので、選ぶと16:9に切り取ります
        <input type="file" accept="image/png,image/jpeg,image/webp" className="block min-h-11 w-full" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
      </label>
      {shown && !cropping && /* eslint-disable-next-line @next/next/no-img-element */ <img src={shown} alt="メイン画像のプレビュー" className="aspect-video w-full rounded-xl object-cover" />}
      {source && !cropping && <button type="button" className="btn btn-white w-full px-3 py-1 text-sm" onClick={() => setCropping(true)}>✂ 画像を切り取る</button>}
      {source && cropping && <CropEditor url={source.url} width={source.width} height={source.height} aspect={ASPECT} initial={rect ?? undefined}
        onApply={(r) => { setCropping(false); void build(source, r); }} onCancel={() => setCropping(false)} />}
      {error && <p role="alert" className="text-berry">{error}</p>}
    </div>
  );
}
