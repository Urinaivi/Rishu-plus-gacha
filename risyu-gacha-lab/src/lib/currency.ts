// アプリ内通貨は「チケット」。表示はここに集約する。
export const CURRENCY = "チケット";
export const ticketText = (n: number) => `${n.toLocaleString("ja-JP")}${CURRENCY}`;
