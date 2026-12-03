// スプライトシート／単体パーツの検証・切り出し（純関数。canvas非依存でテスト可能）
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

/** 単体パーツ画像（64×96、またはその整数倍）の検証＋64×96化 */
export function normalizePart(width: number, height: number, rgba: Uint8ClampedArray): { ok: boolean; error?: string; warning?: string; cell?: Cell } {
  const scale = width / CELL_W;
  if (!Number.isInteger(scale) || scale < 1 || height !== CELL_H * scale) return { ok: false, error: `画像サイズが規格外です（${width}×${height}）。64×96、またはその整数倍にしてください。` };
  const cell = extractCell(rgba, width, scale, 0, 0);
  return { ok: true, cell, warning: cell.blurry ? "ドットの境界に補間が見つかりました。元の64×96画像を推奨します。" : undefined };
}
