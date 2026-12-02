"use client";
import { useCallback, useEffect, useState } from "react";
import { executeDraw, loadState, resetDemo, saveState, type GameState } from "./store";

export function useGame() {
  const [state, setState] = useState<GameState | null>(null);
  useEffect(() => setState(loadState()), []);
  const draw = useCallback((a: Parameters<typeof executeDraw>[1]) => {
    const cur = loadState(); // 他タブの変更も踏まえ、常に最新から計算
    const r = executeDraw(cur, a);
    if (!r.error) { saveState(r.state); setState(r.state); }
    return r;
  }, []);
  const update = useCallback((fn: (s: GameState) => GameState) => { const n = fn(loadState()); saveState(n); setState(n); }, []);
  const reset = useCallback(() => setState(resetDemo()), []);
  return { state, draw, update, reset };
}
