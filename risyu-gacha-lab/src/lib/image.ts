// パーツ画像の形式判定（純関数）。スマホはMIMEタイプが空や別形式になることがあるため、先頭バイトで判定する。
const MB = 1024 * 1024;
export const MAX_PNG_BYTES = 20 * MB;
export const MAX_GIF_BYTES = 2 * MB;
export const MAX_GIF_SIDE = 1024;

export type PartFileCheck = { ok: true; type: "png" | "gif" } | { ok: false; error: string };

export function checkPartFile(head: Uint8Array, size: number): PartFileCheck {
  const ascii = String.fromCharCode(...head.slice(0, 6));
  if (ascii === "GIF87a" || ascii === "GIF89a") {
    if (size > MAX_GIF_BYTES) return { ok: false, error: "GIFが大きすぎます（2MBまで）" };
    const width = head[6] | (head[7] << 8), height = head[8] | (head[9] << 8);
    if (!width || !height || width > MAX_GIF_SIDE || height > MAX_GIF_SIDE)
      return { ok: false, error: `GIFのサイズが対応外です（${width}×${height}）。${MAX_GIF_SIDE}×${MAX_GIF_SIDE}pxまでにしてください` };
    return { ok: true, type: "gif" };
  }
  if ([0x89, 0x50, 0x4e, 0x47].every((byte, i) => head[i] === byte)) {
    if (size > MAX_PNG_BYTES) return { ok: false, error: "画像が大きすぎます（20MBまで）" };
    return { ok: true, type: "png" };
  }
  return { ok: false, error: "PNGかGIFの画像を選択してください（スマホの写真アプリではJPEGに変換されることがあります。「ファイル」から選んでみてください）" };
}

/** 保存済みURL(.gif)と、登録前プレビュー(data URL)の両方を判定する */
export const isGifSrc = (src: string) => src.startsWith("data:image/gif") || /\.gif(?:$|[?#])/i.test(src);
