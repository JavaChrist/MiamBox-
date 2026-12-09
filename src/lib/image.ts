import { AppError } from "@/services/errors";

/** Réduit la photo avant envoi : grand côté maxSide px, JPEG. */
export async function compressImage(file: File, maxSide = 1600): Promise<Blob> {
  const named = /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
  if (file.type && !file.type.startsWith("image/") && !named) throw new AppError("Choisissez une image.");
  if (!file.type && !named) throw new AppError("Choisissez une image.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new AppError("Ce format d'image n'est pas pris en charge. Utilisez une photo JPEG ou PNG.");
  }
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new AppError("Impossible de préparer la photo.");
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!blob) throw new AppError("Impossible de compresser la photo.");
    return blob;
  } finally {
    bitmap.close();
  }
}
