export interface ImageMetadata {
  width: number;
  height: number;
  transparentPixels: number;
  totalPixels: number;
  hasTransparency: boolean;
}

export function analyzeRgba(rgba: Uint8ClampedArray, width: number, height: number): ImageMetadata {
  if (rgba.length !== width * height * 4) throw new Error('Tampon RGBA invalide');
  let transparentPixels = 0;
  for (let index = 3; index < rgba.length; index += 4) {
    if (rgba[index] < 255) transparentPixels += 1;
  }
  const totalPixels = width * height;
  return {
    width,
    height,
    transparentPixels,
    totalPixels,
    hasTransparency: transparentPixels > 0,
  };
}

export function formatImageMetadata(info: ImageMetadata): string {
  const transparency = info.hasTransparency
    ? `Transparence (${Math.round((info.transparentPixels / info.totalPixels) * 100)} %)`
    : 'Sans transparence';
  return `${info.width} × ${info.height} · ${transparency}`;
}

export async function inspectImage(blob: Blob): Promise<ImageMetadata> {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Canvas 2D indisponible');
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    return analyzeRgba(pixels, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
}
