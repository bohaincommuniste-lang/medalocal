import { describe, expect, it } from 'vitest';
import { computeLevelEnvelope, formatAudioMetadata } from '../src/audio-analysis';

describe('audio level preview', () => {
  it('computes an RMS envelope over time', () => {
    const levels = computeLevelEnvelope([new Float32Array([1, 1, 0, 0])], 4, 2);
    expect(levels).toHaveLength(2);
    expect(levels[0].rms).toBe(1);
    expect(levels[0].decibels).toBe(0);
    expect(levels[1].rms).toBe(0);
    expect(levels[1].decibels).toBe(-60);
  });

  it('formats duration, sample rate and channel count', () => {
    expect(formatAudioMetadata({ duration: 1, sampleRate: 44100, channels: 1 })).toBe(
      '1,0 s · 44,1 kHz · Mono',
    );
    expect(formatAudioMetadata({ duration: 12.34, sampleRate: 48000, channels: 2 })).toBe(
      '12,3 s · 48,0 kHz · Stéréo',
    );
  });
});
