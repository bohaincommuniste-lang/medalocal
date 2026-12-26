export function rgbaToNchw(rgba: Uint8ClampedArray, width: number, height: number): Float32Array {
  const pixels = width * height;
  if (rgba.length !== pixels * 4) throw new Error('Tampon RGBA invalide');
  const output = new Float32Array(pixels * 3);
  for (let index = 0; index < pixels; index += 1) {
    const offset = index * 4;
    output[index] = rgba[offset] / 255;
    output[pixels + index] = rgba[offset + 1] / 255;
    output[pixels * 2 + index] = rgba[offset + 2] / 255;
  }
  return output;
}

export function rgbaToAlpha(rgba: Uint8ClampedArray): Uint8ClampedArray {
  if (rgba.length % 4 !== 0) throw new Error('Tampon RGBA invalide');
  const alpha = new Uint8ClampedArray(rgba.length / 4);
  for (let index = 0; index < alpha.length; index += 1) {
    alpha[index] = rgba[index * 4 + 3];
  }
  return alpha;
}

export function nchwToRgba(
  rgb: Float32Array,
  width: number,
  height: number,
  alpha?: Uint8ClampedArray,
): Uint8ClampedArray {
  const pixels = width * height;
  if (rgb.length !== pixels * 3) throw new Error('Tampon RGB invalide');
  const output = new Uint8ClampedArray(pixels * 4);
  for (let index = 0; index < pixels; index += 1) {
    const offset = index * 4;
    output[offset] = Math.round(Math.max(0, Math.min(1, rgb[index])) * 255);
    output[offset + 1] = Math.round(Math.max(0, Math.min(1, rgb[pixels + index])) * 255);
    output[offset + 2] = Math.round(Math.max(0, Math.min(1, rgb[pixels * 2 + index])) * 255);
    output[offset + 3] = alpha?.[index] ?? 255;
  }
  return output;
}

export function normalizeMask(mask: Float32Array): Float32Array {
  if (mask.length === 0) return new Float32Array();
  let min = Infinity;
  let max = -Infinity;
  for (const value of mask) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  const range = max - min;
  if (range === 0) return new Float32Array(mask.length);
  const output = new Float32Array(mask.length);
  for (let index = 0; index < mask.length; index += 1) {
    output[index] = (mask[index] - min) / range;
  }
  return output;
}

export function resizeMaskBilinear(
  mask: Float32Array,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): Float32Array {
  if (mask.length !== sourceWidth * sourceHeight) throw new Error('Mask invalide');
  const output = new Float32Array(targetWidth * targetHeight);
  for (let y = 0; y < targetHeight; y += 1) {
    const sourceY = ((y + 0.5) * sourceHeight) / targetHeight - 0.5;
    const y0 = Math.max(0, Math.min(sourceHeight - 1, Math.floor(sourceY)));
    const y1 = Math.max(0, Math.min(sourceHeight - 1, y0 + 1));
    const ty = Math.max(0, Math.min(1, sourceY - y0));
    for (let x = 0; x < targetWidth; x += 1) {
      const sourceX = ((x + 0.5) * sourceWidth) / targetWidth - 0.5;
      const x0 = Math.max(0, Math.min(sourceWidth - 1, Math.floor(sourceX)));
      const x1 = Math.max(0, Math.min(sourceWidth - 1, x0 + 1));
      const tx = Math.max(0, Math.min(1, sourceX - x0));
      const top = mask[y0 * sourceWidth + x0] * (1 - tx) + mask[y0 * sourceWidth + x1] * tx;
      const bottom = mask[y1 * sourceWidth + x0] * (1 - tx) + mask[y1 * sourceWidth + x1] * tx;
      output[y * targetWidth + x] = top * (1 - ty) + bottom * ty;
    }
  }
  return output;
}

export function applyMask(rgba: Uint8ClampedArray, mask: Float32Array): Uint8ClampedArray {
  const pixels = mask.length;
  if (rgba.length !== pixels * 4) throw new Error('Tampon RGBA invalide');
  const output = new Uint8ClampedArray(rgba);
  for (let index = 0; index < pixels; index += 1) {
    output[index * 4 + 3] = Math.round(rgba[index * 4 + 3] * mask[index]);
  }
  return output;
}
