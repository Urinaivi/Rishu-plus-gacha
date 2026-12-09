// 画像の切り取り範囲の計算（純関数）。座標は元画像のピクセル単位の整数。
export type Rect = { x: number; y: number; w: number; h: number };
export type Handle = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export interface Rgba { width: number; height: number; data: Uint8ClampedArray }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** ハンドルをdx,dy(元画像のpx)だけ動かした範囲。縦横比は自由で、1px未満や画像外にはならない。 */
export function dragRect(start: Rect, handle: Handle, dx: number, dy: number, width: number, height: number): Rect {
  dx = Math.round(dx); dy = Math.round(dy);
  if (handle === "move") {
    return { ...start, x: clamp(start.x + dx, 0, width - start.w), y: clamp(start.y + dy, 0, height - start.h) };
  }
  let left = start.x, right = start.x + start.w, top = start.y, bottom = start.y + start.h;
  if (handle.includes("w")) left = clamp(left + dx, 0, right - 1);
  if (handle.includes("e")) right = clamp(right + dx, left + 1, width);
  if (handle.includes("n")) top = clamp(top + dy, 0, bottom - 1);
  if (handle.includes("s")) bottom = clamp(bottom + dy, top + 1, height);
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export function cropRgba(img: Rgba, rect: Rect): Rgba {
  const x = clamp(Math.round(rect.x), 0, img.width - 1), y = clamp(Math.round(rect.y), 0, img.height - 1);
  const w = clamp(Math.round(rect.w), 1, img.width - x), h = clamp(Math.round(rect.h), 1, img.height - y);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < h; row++) {
    const from = ((y + row) * img.width + x) * 4;
    data.set(img.data.subarray(from, from + w * 4), row * w * 4);
  }
  return { width: w, height: h, data };
}
