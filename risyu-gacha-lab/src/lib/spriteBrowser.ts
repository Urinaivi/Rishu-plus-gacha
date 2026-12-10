import { CELL_H, CELL_W, type Cell } from "./sprite";
import { PART_HEIGHT, PART_WIDTH } from "./avatar/adjustment";

export async function fileToRgba(file: File): Promise<{ width: number; height: number; data: Uint8ClampedArray }> {
  const bmp = await createImageBitmap(file, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingEnabled = false; g.drawImage(bmp, 0, 0);
  return { width: bmp.width, height: bmp.height, data: g.getImageData(0, 0, bmp.width, bmp.height).data };
}
function cellCanvas(cell: Cell) {
  const wide = cell.data.length === PART_WIDTH * PART_HEIGHT * 4; // 単体パーツは広いキャンバス、スプライトシートのマスは64×96
  const w = wide ? PART_WIDTH : CELL_W, h = wide ? PART_HEIGHT : CELL_H;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(cell.data), w, h), 0, 0); return c;
}
export const cellToDataUrl = (cell: Cell) => cellCanvas(cell).toDataURL("image/png");
export const cellToBlob = (cell: Cell) => new Promise<Blob>((res, rej) => cellCanvas(cell).toBlob((b) => (b ? res(b) : rej(new Error("PNG変換に失敗"))), "image/png"));

/** 元画像（RGBA）をdata URLにする。切り取り画面の表示用。 */
export function rgbaToDataUrl(img: { width: number; height: number; data: Uint8ClampedArray }) {
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  return c.toDataURL("image/png");
}
