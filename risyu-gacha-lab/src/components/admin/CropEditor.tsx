"use client";
import { useEffect, useRef, useState } from "react";
import { dragRect, type Handle, type Rect } from "@/lib/crop";

const HANDLES: { h: Handle; style: React.CSSProperties; cursor: string }[] = [
  { h: "nw", style: { left: 0, top: 0 }, cursor: "nwse-resize" }, { h: "n", style: { left: "50%", top: 0 }, cursor: "ns-resize" },
  { h: "ne", style: { left: "100%", top: 0 }, cursor: "nesw-resize" }, { h: "e", style: { left: "100%", top: "50%" }, cursor: "ew-resize" },
  { h: "se", style: { left: "100%", top: "100%" }, cursor: "nwse-resize" }, { h: "s", style: { left: "50%", top: "100%" }, cursor: "ns-resize" },
  { h: "sw", style: { left: 0, top: "100%" }, cursor: "nesw-resize" }, { h: "w", style: { left: 0, top: "50%" }, cursor: "ew-resize" },
];

/** 画像の切り取り枠。枠の中をドラッグで移動、角や辺をドラッグで大きさ（縦横比は自由）を変える。 */
export function CropEditor({ url, width, height, onApply, onCancel }: {
  url: string; width: number; height: number; onApply: (rect: Rect) => void; onCancel: () => void;
}) {
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: width, h: height });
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
    const unit = width / el.getBoundingClientRect().width; // 画面上の1pxが元画像で何pxか
    setRect(dragRect(d.start, d.handle, (e.clientX - d.x) * unit, (e.clientY - d.y) * unit, width, height));
  };
  const up = () => { drag.current = null; };
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;
  const l = pct(rect.x, width), t = pct(rect.y, height), r = pct(rect.x + rect.w, width), bt = pct(rect.y + rect.h, height);

  return (
    <div className="space-y-2">
      <p className="text-xs">枠をドラッグして切り取る範囲を決めます。角や辺で大きさ・縦横比を自由に変えられます。</p>
      <div className="px-[18px] py-[18px]">{/* 端のハンドルも掴めるよう、画像の外側に余白を取る */}
        <div ref={box} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          className="relative mx-auto touch-none select-none bg-[repeating-conic-gradient(#e9dfe6_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]"
          style={{ aspectRatio: `${width} / ${height}`, width: `min(100%, calc(55vh * ${width} / ${height}))` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="切り取り元の画像" draggable={false} className="pixel-img absolute inset-0 h-full w-full" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-plum/50" style={{ clipPath: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l} ${t}, ${l} ${bt}, ${r} ${bt}, ${r} ${t}, ${l} ${t})` }} />
          <div role="group" aria-label="切り取り枠" onPointerDown={down("move")} className="absolute cursor-move border-2 border-berry"
            style={{ left: l, top: t, width: pct(rect.w, width), height: pct(rect.h, height) }}>
            {HANDLES.map(({ h, style, cursor }) => (
              <span key={h} data-handle={h} onPointerDown={down(h)} style={{ ...style, cursor }} className="absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center">
                <span className="size-3.5 rounded-sm border-2 border-berry bg-white" />
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="text-center text-xs tabular-nums">{rect.w}×{rect.h}px（元画像 {width}×{height}px）</p>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" className="btn btn-white whitespace-nowrap px-1 py-1 text-sm" onClick={() => setRect({ x: 0, y: 0, w: width, h: height })}>全体</button>
        <button type="button" className="btn btn-white whitespace-nowrap px-1 py-1 text-sm" onClick={onCancel}>やめる</button>
        <button type="button" className="btn btn-pink whitespace-nowrap px-1 py-1 text-sm" onClick={() => onApply(rect)}>切り取る</button>
      </div>
    </div>
  );
}
