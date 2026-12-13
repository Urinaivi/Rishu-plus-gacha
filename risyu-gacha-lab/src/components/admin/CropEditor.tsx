"use client";
import { useEffect, useRef, useState } from "react";
import { dragRect, maxAspectRect, zoomView, type Handle, type Rect } from "@/lib/crop";

const HANDLES: { h: Handle; style: React.CSSProperties; cursor: string }[] = [
  { h: "nw", style: { left: 0, top: 0 }, cursor: "nwse-resize" }, { h: "n", style: { left: "50%", top: 0 }, cursor: "ns-resize" },
  { h: "ne", style: { left: "100%", top: 0 }, cursor: "nesw-resize" }, { h: "e", style: { left: "100%", top: "50%" }, cursor: "ew-resize" },
  { h: "se", style: { left: "100%", top: "100%" }, cursor: "nwse-resize" }, { h: "s", style: { left: "50%", top: "100%" }, cursor: "ns-resize" },
  { h: "sw", style: { left: 0, top: "100%" }, cursor: "nesw-resize" }, { h: "w", style: { left: 0, top: "50%" }, cursor: "ew-resize" },
];

/** 画像の切り取り枠。枠の中をドラッグで移動、角や辺をドラッグで大きさ（縦横比は自由）を変える。 */
export function CropEditor({ url, width, height, initial, aspect, onApply, onCancel }: {
  url: string; width: number; height: number; initial?: Rect; aspect?: number; // aspect=幅/高さ。指定すると比率を固定
  onApply: (rect: Rect) => void; onCancel: () => void;
}) {
  const whole = { x: 0, y: 0, w: width, h: height };
  const reset = aspect ? maxAspectRect(width, height, aspect) : whole; // 「枠を全体に戻す」の枠
  const [rect, setRect] = useState<Rect>(initial ?? reset);
  const [zoom, setZoom] = useState(true); // 切り取り枠のまわりを拡大して表示し、細かく調整しやすくする
  const [view, setView] = useState<Rect>(() => zoomView(initial ?? reset, width, height));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollIntoView({ block: "center" }); }, []); // 長いフォームの下に出るため、開いたら見える位置へ
  const drag = useRef<{ handle: Handle; x: number; y: number; start: Rect } | null>(null);

  const down = (handle: Handle) => (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    box.current?.setPointerCapture(e.pointerId);
    drag.current = { handle, x: e.clientX, y: e.clientY, start: rect };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current, el = box.current; if (!d || !el) return;
    const unit = shown.w / el.getBoundingClientRect().width; // 画面上の1pxが元画像で何pxか
    setRect(dragRect(d.start, d.handle, (e.clientX - d.x) * unit, (e.clientY - d.y) * unit, width, height, shown, aspect));
  };
  const up = () => {
    if (drag.current && zoom) setView(zoomView(rect, width, height)); // 指を離したら、新しい枠に合わせて拡大し直す
    drag.current = null;
  };
  const shown = zoom ? view : whole;
  const toggleZoom = () => { if (!zoom) setView(zoomView(rect, width, height)); setZoom(!zoom); };
  const pctX = (v: number) => `${((v - shown.x) / shown.w) * 100}%`, pctY = (v: number) => `${((v - shown.y) / shown.h) * 100}%`;
  const l = pctX(rect.x), t = pctY(rect.y), r = pctX(rect.x + rect.w), bt = pctY(rect.y + rect.h);

  return (
    <div className="space-y-2">
      <p className="text-xs">枠をドラッグして切り取る範囲を決めます。{aspect ? "枠の縦横比は固定です。" : "角や辺で大きさ・縦横比を自由に変えられます。"}</p>
      <div className="px-[18px] py-[18px]">{/* 端のハンドルも掴めるよう、画像の外側に余白を取る */}
        <div ref={box} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          className="relative mx-auto touch-none select-none bg-[repeating-conic-gradient(#e9dfe6_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]"
          style={{ aspectRatio: `${shown.w} / ${shown.h}`, width: `min(100%, calc(55vh * ${shown.w} / ${shown.h}))` }}>
          <div className="absolute inset-0 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="切り取り元の画像" draggable={false} className="pixel-img absolute max-w-none"
              style={{ width: `${(width / shown.w) * 100}%`, height: `${(height / shown.h) * 100}%`, left: `${(-shown.x / shown.w) * 100}%`, top: `${(-shown.y / shown.h) * 100}%` }} />
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-plum/50" style={{ clipPath: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l} ${t}, ${l} ${bt}, ${r} ${bt}, ${r} ${t}, ${l} ${t})` }} />
          <div role="group" aria-label="切り取り枠" onPointerDown={down("move")} className="absolute cursor-move border-2 border-berry"
            style={{ left: l, top: t, width: `${(rect.w / shown.w) * 100}%`, height: `${(rect.h / shown.h) * 100}%` }}>
            {HANDLES.map(({ h, style, cursor }) => (
              <span key={h} data-handle={h} onPointerDown={down(h)} style={{ ...style, cursor }} className="absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center">
                <span className="size-3.5 rounded-sm border-2 border-berry bg-white" />
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="text-center text-xs tabular-nums">{rect.w}×{rect.h}px（元画像 {width}×{height}px）</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={zoom} className="btn btn-white whitespace-nowrap px-1 py-1 text-sm" onClick={toggleZoom}>{zoom ? "全体を表示" : "枠を拡大表示"}</button>
        <button type="button" className="btn btn-white whitespace-nowrap px-1 py-1 text-sm" onClick={() => { setRect(reset); setView(zoom ? zoomView(reset, width, height) : whole); }}>枠を全体に戻す</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-white whitespace-nowrap px-1 py-1 text-sm" onClick={onCancel}>やめる</button>
        <button type="button" className="btn btn-pink whitespace-nowrap px-1 py-1 text-sm" onClick={() => onApply(rect)}>切り取る</button>
      </div>
    </div>
  );
}
