// 着せ替えの未保存チェック。ホームやナビへ移動する前に確認する（画面側が__dressDirtyを立てる）。
type Flag = { __dressDirty?: boolean };
export const setDressDirty = (v: boolean) => { (window as unknown as Flag).__dressDirty = v; };
/** 移動してよければtrue。未保存の変更があれば確認し、OKなら未保存フラグを下ろす。 */
export function confirmLeave(): boolean {
  if (!(window as unknown as Flag).__dressDirty) return true;
  if (!confirm("保存していない変更があります。移動しますか？")) return false;
  setDressDirty(false); return true;
}
