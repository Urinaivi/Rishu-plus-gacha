export function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="読み込み中">
      <span className="loading-spinner" aria-hidden="true" />
    </div>
  );
}
