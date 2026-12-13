// 画像の切り取り範囲の計算（純関数）。座標は元画像のピクセル単位の整数。
export type Rect = { x: number; y: number; w: number; h: number };
export type Handle = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export interface Rgba { width: number; height: number; data: Uint8ClampedArray }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** ハンドルをdx,dy(元画像のpx)だけ動かした範囲。縦横比は自由で、1px未満や画像外にはならない。 */
export function dragRect(start: Rect, handle: Handle, dx: number, dy: number, width: number, height: number, view?: Rect, aspect?: number): Rect {
  dx = Math.round(dx); dy = Math.round(dy);
  // 動ける範囲。ズーム表示中は表示範囲(view)の中に収める
  const x0 = view ? view.x : 0, y0 = view ? view.y : 0, x1 = view ? Math.min(width, view.x + view.w) : width, y1 = view ? Math.min(height, view.y + view.h) : height;
  if (handle === "move") {
    return { ...start, x: clamp(start.x + dx, x0, Math.max(x0, x1 - start.w)), y: clamp(start.y + dy, y0, Math.max(y0, y1 - start.h)) };
  }
  let left = start.x, right = start.x + start.w, top = start.y, bottom = start.y + start.h;
  if (handle.includes("w")) left = clamp(left + dx, x0, right - 1);
  if (handle.includes("e")) right = clamp(right + dx, left + 1, x1);
  if (handle.includes("n")) top = clamp(top + dy, y0, bottom - 1);
  if (handle.includes("s")) bottom = clamp(bottom + dy, top + 1, y1);
  const free = { x: left, y: top, w: right - left, h: bottom - top };
  return aspect ? lockAspect(free, start, handle, aspect, { x0, y0, x1, y1 }) : free;
}

/** 縦横比(w/h)を固定したままリサイズする。動かさない側（対角の角・反対の辺）を基準に、範囲内へ収める。 */
function lockAspect(free: Rect, start: Rect, handle: Handle, aspect: number, b: { x0: number; y0: number; x1: number; y1: number }): Rect {
  const west = handle.includes("w"), east = handle.includes("e"), north = handle.includes("n"), south = handle.includes("s");
  let w = free.w, h = free.h;
  if (west || east) h = w / aspect; else w = h * aspect; // 上下の辺だけ動かした時は高さに合わせて幅を決める
  const ax = east ? start.x : west ? start.x + start.w : start.x + start.w / 2;
  const ay = south ? start.y : north ? start.y + start.h : start.y + start.h / 2;
  const roomX = east ? b.x1 - ax : west ? ax - b.x0 : 2 * Math.min(ax - b.x0, b.x1 - ax);
  const roomY = south ? b.y1 - ay : north ? ay - b.y0 : 2 * Math.min(ay - b.y0, b.y1 - ay);
  const k = Math.min(1, roomX / w, roomY / h);
  w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(w / aspect));
  if (h > roomY) { h = Math.max(1, Math.floor(roomY)); w = Math.max(1, Math.round(h * aspect)); }
  const x = east ? ax : west ? ax - w : Math.round(ax - w / 2);
  const y = south ? ay : north ? ay - h : Math.round(ay - h / 2);
  return { x, y, w, h };
}

/** 画像に収まる最大の縦横比(aspect=w/h)の枠を中央に置く。 */
export function maxAspectRect(width: number, height: number, aspect: number): Rect {
  let w = width, h = Math.round(w / aspect);
  if (h > height) { h = height; w = Math.round(h * aspect); }
  return { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), w: Math.max(1, w), h: Math.max(1, h) };
}

/** 切り取り枠が見やすい大きさで映るよう、枠の周りに余白を足した表示範囲（画像内に収める）。 */
export function zoomView(rect: Rect, width: number, height: number, padRatio = 0.25, minPad = 6): Rect {
  const px = Math.max(minPad, Math.round(rect.w * padRatio)), py = Math.max(minPad, Math.round(rect.h * padRatio));
  const left = clamp(rect.x - px, 0, width - 1), top = clamp(rect.y - py, 0, height - 1);
  const right = clamp(rect.x + rect.w + px, left + 1, width), bottom = clamp(rect.y + rect.h + py, top + 1, height);
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** 前回の切り取り範囲を別の画像へ当てはめる。同じサイズならそのまま、違えば比率で換算し、画像内に収める。 */
export function restoreRect(saved: { rect: Rect; width: number; height: number }, width: number, height: number): Rect {
  const sx = width / saved.width, sy = height / saved.height;
  const x = clamp(Math.round(saved.rect.x * sx), 0, width - 1), y = clamp(Math.round(saved.rect.y * sy), 0, height - 1);
  const w = clamp(Math.round(saved.rect.w * sx), 1, width - x), h = clamp(Math.round(saved.rect.h * sy), 1, height - y);
  return { x, y, w, h };
}

export interface BackgroundOptions { color: [number, number, number]; tolerance: number; contiguous: boolean }

/** 四隅のうち最も多い色（透明な隅は除く）。背景色の自動判定に使う。 */
export function detectBackground(img: Rgba): [number, number, number] | null {
  const pts = [[0, 0], [img.width - 1, 0], [0, img.height - 1], [img.width - 1, img.height - 1]];
  const votes = new Map<string, { c: [number, number, number]; n: number }>();
  for (const [x, y] of pts) {
    const i = (y * img.width + x) * 4;
    if (img.data[i + 3] === 0) continue;
    const key = `${img.data[i]},${img.data[i + 1]},${img.data[i + 2]}`;
    const v = votes.get(key) ?? { c: [img.data[i], img.data[i + 1], img.data[i + 2]] as [number, number, number], n: 0 };
    v.n++; votes.set(key, v);
  }
  let best: { c: [number, number, number]; n: number } | null = null;
  for (const v of votes.values()) if (!best || v.n > best.n) best = v;
  return best ? best.c : null;
}

/** 背景色を透明にした新しい画像を返す（元画像は変更しない）。tolerance 0〜100。contiguousなら外周とつながった範囲だけ消す。 */
export function removeBackground(img: Rgba, { color, tolerance, contiguous }: BackgroundOptions): Rgba {
  const { width, height } = img;
  const data = new Uint8ClampedArray(img.data);
  const limit = clamp(tolerance, 0, 100) * 2.55;
  const near = (p: number) => data[p + 3] === 0 || (Math.abs(data[p] - color[0]) <= limit && Math.abs(data[p + 1] - color[1]) <= limit && Math.abs(data[p + 2] - color[2]) <= limit);
  if (!contiguous) {
    for (let p = 0; p < data.length; p += 4) if (near(p)) data[p + 3] = 0;
    return { width, height, data };
  }
  const seen = new Uint8Array(width * height), stack: number[] = [];
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = y * width + x;
    if (seen[i] || !near(i * 4)) return;
    seen[i] = 1; stack.push(i);
  };
  for (let x = 0; x < width; x++) { push(x, 0); push(x, height - 1); }
  for (let y = 0; y < height; y++) { push(0, y); push(width - 1, y); }
  while (stack.length) {
    const i = stack.pop()!, x = i % width, y = (i - x) / width;
    data[i * 4 + 3] = 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  return { width, height, data };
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
