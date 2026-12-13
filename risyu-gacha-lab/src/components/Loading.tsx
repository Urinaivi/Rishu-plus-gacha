export function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="読み込み中">
      <div className="flex flex-col items-center gap-3" aria-hidden="true">
        <div className="loading-hearts"><span>♥</span><span>♥</span><span>♥</span></div>
        <small className="loading-label">よみこみ中…</small>
      </div>
    </div>
  );
}
