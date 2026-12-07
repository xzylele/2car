// Shrinks photos in the browser before upload: phone photos are often 4–8 MB,
// a 1600px JPEG is ~300 KB and looks the same on the site.
const MAX_SIDE = 1600;
const QUALITY = 0.82;

export async function resizeImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // Browser cannot decode it (e.g. HEIC on Chrome): upload as-is if it is a web format.
    if (/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    throw new Error("unsupported");
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", QUALITY),
  );
}
