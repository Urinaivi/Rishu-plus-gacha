"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";

export function AdminModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-[22px] border-0 bg-transparent p-0 backdrop:bg-plum/60"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="card space-y-3 p-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-bold">{title}</h2>
          <button type="button" className="btn btn-white px-3 py-1 text-xs" onClick={onClose}>閉じる</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
