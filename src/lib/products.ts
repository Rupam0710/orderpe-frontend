// Product helpers (§2.6). Pure ones are tested in lib.test.ts; downsize needs a browser canvas.

/** Scale (w, h) so the longest side is at most `max`, never up. */
export function fitWithin(w: number, h: number, max: number): { w: number; h: number } {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * s), h: Math.round(h * s) };
}

/** 89900 → "899", 34950 → "349.50": the ₹ price field's starting value. */
export const rupeeInput = (paise: number) => (paise / 100).toFixed(2).replace(/\.00$/, "");

/** A main photo plus this many more (the server caps it too). */
export const MAX_MORE = 5;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/**
 * Phone photos are 2–5 MB and the server takes 1 MB (G14), so shrink to 1600 px JPEG at 0.8.
 * White background: a transparent PNG would otherwise turn black in JPEG.
 */
export async function downsize(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const { w, h } = fitWithin(bmp.width, bmp.height, 1600);
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Couldn't read that photo"))), "image/jpeg", 0.8));
}
