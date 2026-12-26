import { describe, expect, it } from 'vitest';
import { analyzeRgba, formatImageMetadata } from '../src/image-inspector';

describe('image metadata', () => {
  it('reports an opaque image without transparency', () => {
    const info = analyzeRgba(new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]), 2, 1);
    expect(info).toEqual({
      width: 2,
      height: 1,
      transparentPixels: 0,
      totalPixels: 2,
      hasTransparency: false,
    });
    expect(formatImageMetadata(info)).toBe('2 × 1 · Sans transparence');
  });

  it('reports partial transparency from the alpha channel', () => {
    const info = analyzeRgba(new Uint8ClampedArray([255, 0, 0, 0, 0, 255, 0, 128]), 2, 1);
    expect(info.transparentPixels).toBe(2);
    expect(info.hasTransparency).toBe(true);
    expect(formatImageMetadata(info)).toBe('2 × 1 · Transparence (100 %)');
  });
});
