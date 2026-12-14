// スプライトシート／単体パーツの検証・切り出し（純関数。canvas非依存でテスト可能）
import { BODY_X, BODY_Y, PART_HEIGHT, PART_WIDTH } from "./avatar/adjustment";
export const CELL_W = 64, CELL_H = 96, COLS = 4, ROWS = 4;
export interface Cell { data: Uint8ClampedArray; empty: boolean; blurry: boolean }
export interface SplitResult { ok: boolean; scale: number; errors: string[]; warnings: string[]; cells: Cell[] }

/** 1マス(64×96)を切り出す。scale>1なら各scale×scaleブロックの中心を最近傍サンプリング（変形・切り詰めはしない） */
export function extractCell(rgba: Uint8ClampedArray, width: number, scale: number, col: number, row: number): Cell {
  const out = new Uint8ClampedArray(CELL_W * CELL_H * 4);
  let empty = true, blurry = false;
  const half = Math.floor(scale / 2);
  for (let y = 0; y < CELL_H; y++) for (let x = 0; x < CELL_W; x++) {
    const bx = (col * CELL_W + x) * scale, by = (row * CELL_H + y) * scale;
    const s = ((by + half) * width + (bx + half)) * 4;
    for (let k = 0; k < 4; k++) out[(y * CELL_W + x) * 4 + k] = rgba[s + k];
    if (out[(y * CELL_W + x) * 4 + 3] !== 0) empty = false;
    if (scale > 1 && !blurry) {
      scan: for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        const p = ((by + dy) * width + bx + dx) * 4;
        for (let k = 0; k < 4; k++) if (rgba[p + k] !== rgba[s + k]) { blurry = true; break scan; }
      }
    }
  }
  return { data: out, empty, blurry };
}

export function splitSheet(width: number, height: number, rgba: Uint8ClampedArray): SplitResult {
  const w0 = COLS * CELL_W, h0 = ROWS * CELL_H; // 256×384
  const scale = width / w0;
  if (!Number.isInteger(scale) || scale < 1 || height !== h0 * scale)
    return { ok: false, scale: 0, cells: [], warnings: [], errors: [`画像サイズが規格外です（${width}×${height}）。256×384、またはその整数倍（512×768 など）の画像を使ってください。変形・切り詰めは行いません。`] };
  const cells: Cell[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push(extractCell(rgba, width, scale, c, r));
  const warnings: string[] = [];
  if (scale > 1) warnings.push(`${scale}倍に拡大された画像です。各マスを最近傍で64×96に戻します。`);
  const nb = cells.filter((c) => c.blurry).length;
  if (nb) warnings.push(`${nb}マスでドットの境界に補間（にじみ）が見つかりました。元の256×384画像を使うと正確です。`);
  return { ok: true, scale, errors: [], warnings, cells };
}

const MAX_PART_WIDTH = 4096;
const MAX_PART_HEIGHT = 4096;

/** 単体パーツを広いキャンバス(132×136)へ正規化する。132×136ちょうどの画像はそのまま使い、
 *  それ以外は従来どおり縦横比を保って64×96へ収め、ボディ位置(BODY_X, BODY_Y)の中央に置く。 */
export function normalizePart(width: number, height: number, rgba: Uint8ClampedArray): { ok: boolean; error?: string; warning?: string; cell?: Cell } {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
    return { ok: false, error: "画像サイズを読み取れませんでした。" };
  if (width > MAX_PART_WIDTH || height > MAX_PART_HEIGHT)
    return { ok: false, error: `画像が大きすぎます（${width}×${height}）。最大${MAX_PART_WIDTH}×${MAX_PART_HEIGHT}pxまで対応します。` };
  if (rgba.length !== width * height * 4)
    return { ok: false, error: "画像データが不完全です。" };

  if (width === PART_WIDTH && height === PART_HEIGHT) {
    let empty = true;
    for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 0) { empty = false; break; }
    return { ok: true, cell: { data: new Uint8ClampedArray(rgba), empty, blurry: false } };
  }
  const out = new Uint8ClampedArray(PART_WIDTH * PART_HEIGHT * 4);
  const scale = Math.min(CELL_W / width, CELL_H / height);
  const dw = Math.max(1, Math.round(width * scale));
  const dh = Math.max(1, Math.round(height * scale));
  const dx = BODY_X + Math.floor((CELL_W - dw) / 2);
  const dy = BODY_Y + Math.floor((CELL_H - dh) / 2);
  let empty = true;

  for (let y = 0; y < dh; y++) {
    const sy = Math.min(height - 1, Math.floor(y * height / dh));
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(width - 1, Math.floor(x * width / dw));
      const from = (sy * width + sx) * 4;
      const to = ((dy + y) * PART_WIDTH + dx + x) * 4;
      for (let k = 0; k < 4; k++) out[to + k] = rgba[from + k];
      if (rgba[from + 3] !== 0) empty = false;
    }
  }
  return { ok: true, cell: { data: out, empty, blurry: false }, warning: width !== CELL_W || height !== CELL_H ? `${width}×${height}pxを64×96pxへ縦横比を保って合わせました。位置を保ちたい場合は132×136pxの画像を使ってください。` : undefined };
}
