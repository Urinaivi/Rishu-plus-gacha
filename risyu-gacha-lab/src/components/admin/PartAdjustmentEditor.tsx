"use client";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { defaultPartAdjustment } from "@/lib/avatar/adjustment";
import type { Category, PartAdjustment } from "@/lib/gacha/engine";

function Control({ label, value, min, max, step, onChange }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void;
}) {
  const update = (next: number) => { if (Number.isFinite(next)) onChange(Math.max(min, Math.min(max, next))); };
  return (
    <label className="grid grid-cols-[1fr_auto] items-center gap-x-2 text-xs">
      <span>{label}</span>
      <input type="number" className="min-h-10 w-20 rounded-lg border-2 border-rose bg-white px-2 text-right" value={value}
        min={min} max={max} step={step} onChange={(e) => update(e.currentTarget.valueAsNumber)} />
      <input type="range" className="col-span-2 w-full" aria-label={label} value={value} min={min} max={max} step={step}
        onChange={(e) => update(e.currentTarget.valueAsNumber)} />
    </label>
  );
}

export function PartAdjustmentEditor({ category, name, src, value, onChange }: {
  category: Category; name: string; src?: string; value: PartAdjustment; onChange: (value: PartAdjustment) => void;
}) {
  const drag = useRef<{ pointerId: number; x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const [scale, setScale] = useState(2); // スマホでは2倍にして、2つのプレビューを画面内に収める
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 480px)");
    const apply = () => setScale(wide.matches ? 3 : 2);
    apply(); wide.addEventListener("change", apply);
    return () => wide.removeEventListener("change", apply);
  }, []);
  const update = (key: keyof PartAdjustment, next: number) => onChange({ ...value, [key]: next });
  const reset = () => onChange(defaultPartAdjustment(category, name));
  const uniformScale = Number(Math.sqrt(value.scaleX * value.scaleY).toFixed(2));
  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, offsetX: value.offsetX, offsetY: value.offsetY };
  };
  const moveDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.pointerId !== e.pointerId) return;
    onChange({
      ...value,
      offsetX: Math.max(-96, Math.min(96, Math.round(start.offsetX + (e.clientX - start.x) / scale))),
      offsetY: Math.max(-96, Math.min(96, Math.round(start.offsetY + (e.clientY - start.y) / scale))),
    });
  };
  const stopDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  };

  return (
    <section className="card space-y-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">サイズ・位置調整</h3>
        <button type="button" className="btn btn-white px-3 py-1 text-xs" onClick={reset}>調整値を初期化</button>
      </div>
      {src ? (
        <div className="flex flex-wrap justify-center gap-2 text-center text-xs">
          <div className="space-y-1">
            <p>初期状態</p>
            <div className="mx-auto w-fit rounded-lg bg-petal p-1"><Avatar scale={scale} layers={["/avatar/base_body.png", src]} /></div>
          </div>
          <div className="space-y-1">
            <p>調整後（ドラッグで移動）</p>
            <div className="mx-auto w-fit touch-none select-none rounded-lg bg-petal p-1"
              onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag}>
              <div className="relative">
                <Avatar scale={scale} layers={["/avatar/base_body.png", src]} adjustments={{ [src]: value }} />
                <span aria-hidden="true" className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sky-600 shadow"
                  style={{ left: value.anchorX * scale, top: value.anchorY * scale }} />
              </div>
            </div>
          </div>
        </div>
      ) : <p className="text-xs opacity-70">画像を登録すると、ボディに重ねたプレビューを表示します。</p>}
      <Control label="全体倍率（縦横を同じ値に設定）" value={uniformScale} min={0.1} max={4} step={0.05}
        onChange={(next) => onChange({ ...value, scaleX: next, scaleY: next })} />
      <div className="grid grid-cols-2 gap-3">
        <Control label="横方向の倍率" value={value.scaleX} min={0.1} max={4} step={0.05} onChange={(next) => update("scaleX", next)} />
        <Control label="縦方向の倍率" value={value.scaleY} min={0.1} max={4} step={0.05} onChange={(next) => update("scaleY", next)} />
        <Control label="X移動（px）" value={value.offsetX} min={-96} max={96} step={1} onChange={(next) => update("offsetX", next)} />
        <Control label="Y移動（px）" value={value.offsetY} min={-96} max={96} step={1} onChange={(next) => update("offsetY", next)} />
        <Control label="基準点X（元画像px）" value={value.anchorX} min={0} max={64} step={1} onChange={(next) => update("anchorX", next)} />
        <Control label="基準点Y（元画像px）" value={value.anchorY} min={0} max={96} step={1} onChange={(next) => update("anchorY", next)} />
      </div>
      <p className="text-xs opacity-70">基準点は元画像の64×96座標です。倍率変更時も基準点を保ちます。</p>
    </section>
  );
}
