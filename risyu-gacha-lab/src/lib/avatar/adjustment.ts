import type { Category, PartAdjustment } from "../gacha/engine";

// パーツ画像は余白付きの広いキャンバス(132×136)に載せる。ボディ(64×96)はその中の(BODY_X, BODY_Y)に置く。
// 基準点(anchorX/Y)は従来どおり「ボディ左上が原点の座標」なので、既存の調整値はそのまま使える。
export const BODY_WIDTH = 64;
export const BODY_HEIGHT = 96;
export const PART_WIDTH = 132;
export const PART_HEIGHT = 136;
export const BODY_X = 31;
export const BODY_Y = 23;
export const MAX_OFFSET = 140;

export function defaultAnchor(category: Category, name = ""): { anchorX: number; anchorY: number } {
  const anchorY: Record<Category, number> = {
    back_hair: 8,
    front_hair: 8,
    eyes: 38,
    mouth: 48,
    cheek: 42,
    top: 30,
    bottom: 52,
    onepiece: 30,
    shoes: 90,
    hair_acc: 14,
    acc: /ネックレス|necklace/i.test(name) ? 30 : 40,
  };
  return { anchorX: 32, anchorY: anchorY[category] };
}

export function defaultPartAdjustment(category: Category, name = ""): PartAdjustment {
  return { scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0, ...defaultAnchor(category, name) };
}

export function normalizePartAdjustment(value: unknown, category: Category, name = ""): PartAdjustment {
  const defaults = defaultPartAdjustment(category, name);
  if (!value || typeof value !== "object") return defaults;
  const input = value as Partial<Record<keyof PartAdjustment, unknown>>;
  const bounded = (key: keyof PartAdjustment, fallback: number, min: number, max: number) => {
    const n = input[key];
    return typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  return {
    scaleX: bounded("scaleX", defaults.scaleX, 0.1, 4),
    scaleY: bounded("scaleY", defaults.scaleY, 0.1, 4),
    offsetX: bounded("offsetX", defaults.offsetX, -MAX_OFFSET, MAX_OFFSET),
    offsetY: bounded("offsetY", defaults.offsetY, -MAX_OFFSET, MAX_OFFSET),
    anchorX: bounded("anchorX", defaults.anchorX, -BODY_X, PART_WIDTH - BODY_X),
    anchorY: bounded("anchorY", defaults.anchorY, -BODY_Y, PART_HEIGHT - BODY_Y),
  };
}

/** Scale only the non-transparent drawing bounds, retaining their original canvas coordinates. */
export function transformPartPixels(
  source: Uint8ClampedArray,
  adjustment: PartAdjustment,
): Uint8ClampedArray {
  if (source.length !== PART_WIDTH * PART_HEIGHT * 4) {
    throw new Error(`Part image must be ${PART_WIDTH}×${PART_HEIGHT}`);
  }
  const { scaleX, scaleY, offsetX, offsetY } = adjustment;
  const anchorX = adjustment.anchorX + BODY_X, anchorY = adjustment.anchorY + BODY_Y; // ボディ座標→キャンバス座標
  if (![scaleX, scaleY, offsetX, offsetY, anchorX, anchorY].every(Number.isFinite) || scaleX <= 0 || scaleY <= 0) {
    throw new Error("Invalid part adjustment");
  }

  const output = new Uint8ClampedArray(source.length);
  let minX = PART_WIDTH, minY = PART_HEIGHT, maxX = -1, maxY = -1;
  for (let y = 0; y < PART_HEIGHT; y++) for (let x = 0; x < PART_WIDTH; x++) {
    if (source[(y * PART_WIDTH + x) * 4 + 3] === 0) continue;
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  if (maxX < minX) return output;

  const left = anchorX + offsetX + (minX - anchorX) * scaleX;
  const right = anchorX + offsetX + (maxX + 1 - anchorX) * scaleX;
  const top = anchorY + offsetY + (minY - anchorY) * scaleY;
  const bottom = anchorY + offsetY + (maxY + 1 - anchorY) * scaleY;
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(PART_HEIGHT, Math.ceil(bottom)); y++) {
    const sourceY = Math.floor(anchorY + (y + 0.5 - anchorY - offsetY) / scaleY);
    if (sourceY < minY || sourceY > maxY) continue;
    for (let x = Math.max(0, Math.floor(left)); x < Math.min(PART_WIDTH, Math.ceil(right)); x++) {
      const sourceX = Math.floor(anchorX + (x + 0.5 - anchorX - offsetX) / scaleX);
      if (sourceX < minX || sourceX > maxX) continue;
      const from = (sourceY * PART_WIDTH + sourceX) * 4;
      const to = (y * PART_WIDTH + x) * 4;
      output[to] = source[from]; output[to + 1] = source[from + 1];
      output[to + 2] = source[from + 2]; output[to + 3] = source[from + 3];
    }
  }
  return output;
}
