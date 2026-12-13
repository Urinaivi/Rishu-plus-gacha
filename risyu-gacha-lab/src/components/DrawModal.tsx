"use client";
import { useEffect, useRef, useState } from "react";
import { PRICE_SINGLE, PRICE_TEN } from "@/lib/gacha/engine";
import { Tickets } from "@/components/Ticket";
import { PityGauge } from "@/components/PityGauge";

/** ガチャを引くモーダル。1回／10連、天井ゲージ、チケット残数をまとめて見せる。引く処理は呼び出し側。 */
export function DrawModal({ coins, pity, canDraw = true, onDraw, onClose }: {
  coins: number; pity: number; canDraw?: boolean; onDraw: (count: 1 | 10) => Promise<string | undefined>; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const d = ref.current; if (!d) return;
    d.showModal(); return () => d.close();
  }, []);
  const go = async (count: 1 | 10) => {
    if (busy) return; // 二重タップ防止
    setBusy(true); setError("");
    const e = await onDraw(count);
    setBusy(false);
    if (e) setError(e); // 成功時は呼び出し側が画面を切り替える
  };
  return (
    <dialog ref={ref} aria-label="ガチャを引く"
      className="m-auto w-[calc(100%-2rem)] max-w-xs rounded-[22px] border-0 bg-transparent p-0 backdrop:bg-plum/50"
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="card space-y-4 p-5 text-center">
        <p className="text-lg font-bold">ガチャを引く</p>
        <PityGauge pity={pity} />
        <p className="text-sm font-bold">チケット残り　<Tickets n={coins} /></p>
        {error && <p role="alert" className="rounded-xl bg-petal p-2 text-sm text-berry">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <button className="btn btn-pink" disabled={busy || !canDraw || coins < PRICE_SINGLE} onClick={() => go(1)}>1回<br /><small>{PRICE_SINGLE}チケット</small></button>
          <button className="btn btn-pink" disabled={busy || !canDraw || coins < PRICE_TEN} onClick={() => go(10)}>10連<br /><small>{PRICE_TEN}チケット</small></button>
        </div>
        <button className="btn btn-white w-full" disabled={busy} onClick={onClose}>閉じる</button>
      </div>
    </dialog>
  );
}
