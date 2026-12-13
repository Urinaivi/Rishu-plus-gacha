"use client";
import { useCallback, useEffect, useState } from "react";
import { executeDraw, loadState, resetDemo, saveState, type DrawResult, type GameState } from "./store";
import type { Equipment } from "../avatar/equipment";
import { sb, supabaseConfigured } from "../supabase/client";
import { useAuth } from "../supabase/auth";
import { drawRemote, loadRemote } from "../supabase/remote";

type DrawArgs = { requestId: string; themeId: string; count: 1 | 10 };
/** Supabase設定あり＝本番モード(サーバー側抽選・DB保存)、なし＝デモモード(localStorage) */
export function useGame() {
  const { userId } = useAuth();
  const [state, setState] = useState<GameState | null>(null);
  const [loadError, setLoadError] = useState("");
  const reload = useCallback(async () => {
    try {
      if (supabaseConfigured) { if (userId) setState(await loadRemote(userId)); } else setState(loadState());
      setLoadError("");
    } catch { setLoadError("データを読み込めませんでした。通信を確認して再読み込みしてください"); }
  }, [userId]);
  useEffect(() => { reload(); }, [reload]);

  const draw = useCallback(async (a: DrawArgs): Promise<{ result?: DrawResult; error?: string }> => {
    if (supabaseConfigured) { const r = await drawRemote(a); if (r.result) await reload(); return r; }
    const r = executeDraw(loadState(), a);
    if (!r.error) { saveState(r.state); setState(r.state); }
    return { result: r.result, error: r.error };
  }, [reload]);

  const mutate = useCallback(async (remote: () => PromiseLike<{ error: unknown }>, local: (s: GameState) => GameState) => {
    if (supabaseConfigured) { const { error } = await remote(); if (error) return false; await reload(); return true; }
    const n = local(loadState()); saveState(n); setState(n); return true;
  }, [reload]);

  const saveEquipment = (eq: Equipment) => mutate(
    () => sb().from("avatar_equipment").upsert({ user_id: userId, equipment: eq }), (s) => ({ ...s, equipment: eq }));
  const addOutfit = (name: string, eq: Equipment) => mutate(
    async () => { // 0018未適用でも保存できるよう、sort_order付きが失敗したら付けずに再試行
      const next = (state?.outfits.length ?? 0) + 1;
      const r = await sb().from("avatar_outfits").insert({ user_id: userId, name, equipment: eq, sort_order: next });
      return r.error ? sb().from("avatar_outfits").insert({ user_id: userId, name, equipment: eq }) : r;
    },
    (s) => ({ ...s, outfits: [...s.outfits, { id: crypto.randomUUID(), name, equipment: eq }].slice(-30) }));
  const renameOutfit = (id: string, name: string) => mutate(
    () => sb().from("avatar_outfits").update({ name }).eq("id", id), (s) => ({ ...s, outfits: s.outfits.map((o) => (o.id === id ? { ...o, name } : o)) }));
  /** ids の並びが新しい順番 */
  const reorderOutfits = (ids: string[]) => mutate(
    async () => {
      const rs = await Promise.all(ids.map((id, i) => sb().from("avatar_outfits").update({ sort_order: i + 1 }).eq("id", id)));
      return { error: rs.find((r) => r.error)?.error ?? null };
    },
    (s) => ({ ...s, outfits: ids.map((id) => s.outfits.find((o) => o.id === id)!).filter(Boolean) }));
  const removeOutfit = (id: string) => mutate(
    () => sb().from("avatar_outfits").delete().eq("id", id), (s) => ({ ...s, outfits: s.outfits.filter((o) => o.id !== id) }));
  const reset = useCallback(() => setState(resetDemo()), []);
  return { state, loadError, draw, saveEquipment, addOutfit, removeOutfit, renameOutfit, reorderOutfits, reset, demo: !supabaseConfigured };
}
