export const field = "min-h-11 w-full rounded-xl border-2 border-rose bg-white px-3 text-sm";
export const toLocalInput = (iso: string | null) => {
  if (!iso) return ""; const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
export const rid = () => crypto.randomUUID().slice(0, 8);
