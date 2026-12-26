import { describe, expect, it } from 'vitest';
import {
  applyMask,
  normalizeMask,
  nchwToRgba,
  resizeMaskBilinear,
  rgbaToAlpha,
  rgbaToNchw,
} from '../src/ai-utils';

describe('IA image utilities', () => {
  it('converts RGBA pixels to planar RGB', () => {
    expect(rgbaToNchw(new Uint8ClampedArray([255, 0, 0, 255]), 1, 1)).toEqual(
      new Float32Array([1, 0, 0]),
    );
  });

  it('converts model output back to RGBA with alpha', () => {
    expect(nchwToRgba(new Float32Array([1, 0, 0]), 1, 1, new Uint8ClampedArray([128]))).toEqual(
      new Uint8ClampedArray([255, 0, 0, 128]),
    );
  });

  it('normalizes a saliency mask', () => {
    expect(normalizeMask(new Float32Array([2, 4, 6]))).toEqual(
      new Float32Array([0, 0.5, 1]),
    );
  });

  it('resizes a mask and applies it to alpha', () => {
    const mask = resizeMaskBilinear(new Float32Array([0, 1]), 2, 1, 4, 1);
    expect(mask).toHaveLength(4);
    const rgba = applyMask(new Uint8ClampedArray([255, 0, 0, 255]), new Float32Array([0.5]));
    expect(rgba).toEqual(new Uint8ClampedArray([255, 0, 0, 128]));
  });

  it('extracts alpha without reading color channels', () => {
    expect(rgbaToAlpha(new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 128]))).toEqual(
      new Uint8ClampedArray([255, 128]),
    );
  });
});
