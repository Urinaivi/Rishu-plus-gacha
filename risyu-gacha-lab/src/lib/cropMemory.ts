// 前回の切り取り範囲を、この端末のブラウザに覚えておく（読み書きに失敗しても動作は変えない）。
import type { Rect } from "./crop";

const KEY = "gacha-lab:last-crop", REUSE_KEY = "gacha-lab:reuse-crop";
export type SavedCrop = { rect: Rect; width: number; height: number };

export function loadCrop(): SavedCrop | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const ok = v && [v.width, v.height, v.rect?.x, v.rect?.y, v.rect?.w, v.rect?.h].every((n: unknown) => typeof n === "number" && Number.isFinite(n)) && v.width > 0 && v.height > 0 && v.rect.w > 0 && v.rect.h > 0;
    return ok ? (v as SavedCrop) : null;
  } catch { return null; }
}
export function saveCrop(value: SavedCrop) { try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* 保存できなくても続行 */ } }
export function loadReuse(): boolean { try { return localStorage.getItem(REUSE_KEY) !== "0"; } catch { return true; } }
export function saveReuse(on: boolean) { try { localStorage.setItem(REUSE_KEY, on ? "1" : "0"); } catch { /* 同上 */ } }
