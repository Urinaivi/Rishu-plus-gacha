"use client";
// 結果画像の生成(アプリ内canvas)と、アルバムの保存・閲覧。端末のスクリーンショット機能は使わない。
import { useCallback, useEffect, useState } from "react";
import type { Item, Rarity } from "./gacha/engine";
import type { DrawResult } from "./demo/store";
import { sb, supabaseConfigured } from "./supabase/client";
import { useAuth } from "./supabase/auth";

const RC: Record<Rarity, string> = { N: "#CFC6D4", R: "#9AD6F0", SR: "#C9A7F5", SSR: "#FFC94D", SECRET: "#FF7AB6" };

function loadImage(url?: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    if (!url) return res(null);
    const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = url;
  });
}
const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

export async function renderResultImage(result: DrawResult, themeName: string, emoji: string, get: (id: string) => Item): Promise<Blob> {
  const n = result.pulls.length, cols = n === 1 ? 1 : 5, rows = Math.ceil(n / cols);
  const sc = n === 1 ? 3 : 2, cw = n === 1 ? 240 : 164, ch = sc * 96 + 56, gap = 12, pad = 28, head = 110, foot = 50;
  const W = pad * 2 + cols * cw + (cols - 1) * gap, H = head + rows * ch + (rows - 1) * gap + foot + pad;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, W, H); grad.addColorStop(0, "#FFE3EC"); grad.addColorStop(1, "#E9E0FF");
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  g.fillStyle = "#5A3050"; g.textAlign = "center";
  g.font = `bold 34px ${font}`; g.fillText(`${emoji} ${themeName}`, W / 2, 52);
  g.font = `18px ${font}`; g.fillText(`${result.count === 10 ? "10連" : "1回"}　${new Date(result.at).toLocaleString("ja-JP")}`, W / 2, 84);
  const imgs = await Promise.all(result.pulls.map((p) => loadImage(get(p.itemId).imageUrl)));
  result.pulls.forEach((p, i) => {
    const x = pad + (i % cols) * (cw + gap), y = head + Math.floor(i / cols) * (ch + gap), it = get(p.itemId);
    g.fillStyle = "#fff"; rr(g, x, y, cw, ch, 18); g.fill();
    g.lineWidth = 4; g.strokeStyle = RC[p.rarity]; rr(g, x, y, cw, ch, 18); g.stroke();
    const im = imgs[i];
    if (im) { g.imageSmoothingEnabled = false; const fit = Math.min(64 * sc / im.width, 96 * sc / im.height), dw = im.width * fit, dh = im.height * fit; g.drawImage(im, x + (cw - dw) / 2, y + 8 + (96 * sc - dh) / 2, dw, dh); }
    else { g.font = `${40 * sc}px ${font}`; g.fillText(emoji, x + cw / 2, y + 8 + 66 * sc); }
    g.fillStyle = RC[p.rarity]; rr(g, x + 8, y + 8, p.rarity === "SECRET" ? 64 : 44, 22, 11); g.fill();
    g.fillStyle = "#fff"; g.font = `bold 14px ${font}`; g.fillText(p.rarity === "SECRET" ? "SECRET" : p.rarity, x + 8 + (p.rarity === "SECRET" ? 32 : 22), y + 24);
    if (p.isNew) { g.fillStyle = "#C2527F"; rr(g, x + cw - 52, y + 8, 44, 22, 11); g.fill(); g.fillStyle = "#fff"; g.fillText("NEW", x + cw - 30, y + 24); }
    g.fillStyle = "#5A3050"; g.font = `bold ${n === 1 ? 20 : 15}px ${font}`; g.fillText(it.name, x + cw / 2, y + ch - 18, cw - 12);
  });
  g.fillStyle = "#C2527F"; g.font = `16px ${font}`; g.fillText("Risyu+ Gacha Lab", W / 2, H - 22);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}

export interface AlbumMeta { themeName: string; count: number; at: string }
export interface AlbumEntry { id: string; url: string; meta: AlbumMeta }
const KEY = "risyu-gacha-lab:album:v1", DEMO_MAX = 20;
const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b); });

export function useAlbum() {
  const { userId } = useAuth();
  const [list, setList] = useState<AlbumEntry[] | null>(null);
  const reload = useCallback(async () => {
    if (!supabaseConfigured) { try { setList(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { setList([]); } return; }
    if (!userId) return;
    const { data } = await sb().from("albums").select("id,image_path,meta").eq("user_id", userId).order("created_at", { ascending: false }).limit(60);
    const rows = data ?? [];
    const signed = rows.length ? await sb().storage.from("albums").createSignedUrls(rows.map((r) => r.image_path), 3600) : { data: [] as { signedUrl: string }[] };
    setList(rows.map((r, i) => ({ id: r.id, url: signed.data?.[i]?.signedUrl ?? "", meta: r.meta as AlbumMeta })));
  }, [userId]);
  useEffect(() => { reload(); }, [reload]);

  const save = useCallback(async (blob: Blob, meta: AlbumMeta) => {
    if (!supabaseConfigured) {
      const cur: AlbumEntry[] = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      localStorage.setItem(KEY, JSON.stringify([{ id: crypto.randomUUID(), url: await toDataUrl(blob), meta }, ...cur].slice(0, DEMO_MAX))); // 容量超過時は例外→呼び出し側で通知
      return reload();
    }
    const id = crypto.randomUUID(), path = `${userId}/${id}.png`; // 先頭フォルダ=本人ID（Storage RLSで本人のみ）
    const up = await sb().storage.from("albums").upload(path, blob, { contentType: "image/png" });
    if (up.error) throw up.error;
    const ins = await sb().from("albums").insert({ id, user_id: userId, image_path: path, meta });
    if (ins.error) { await sb().storage.from("albums").remove([path]); throw ins.error; }
    return reload();
  }, [userId, reload]);

  const remove = useCallback(async (id: string) => {
    if (!supabaseConfigured) { localStorage.setItem(KEY, JSON.stringify((JSON.parse(localStorage.getItem(KEY) ?? "[]") as AlbumEntry[]).filter((e) => e.id !== id))); return reload(); }
    const { data } = await sb().from("albums").select("image_path").eq("id", id).maybeSingle();
    if (data) await sb().storage.from("albums").remove([data.image_path]);
    await sb().from("albums").delete().eq("id", id); return reload();
  }, [reload]);
  return { list, save, remove };
}
