import { describe, expect, it } from 'vitest';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { convertWithFfmpeg, loadFfmpeg } from '../src/ffmpeg';

function makeWav(): Uint8Array {
  const sampleRate = 8000;
  const samples = 800;
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(offset + index, text.charCodeAt(index));
    }
  };
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, samples * 2, true);
  for (let index = 0; index < samples; index += 1) {
    const sample = Math.sin((index / samples) * Math.PI * 8) * 0.25 * 32767;
    view.setInt16(44 + index * 2, sample, true);
  }
  return new Uint8Array(buffer);
}

describe('ffmpeg.wasm integration', () => {
  it('converts a real WAV file to MP3 in the WASM core', async () => {
    const coreRoot = new URL('../node_modules/@ffmpeg/core/dist/esm/', import.meta.url);
    const ffmpeg = new FFmpeg();
    await loadFfmpeg(
      ffmpeg,
      new URL('ffmpeg-core.js', coreRoot).href,
      new URL('ffmpeg-core.wasm', coreRoot).href,
    );
    const result = await convertWithFfmpeg(ffmpeg, makeWav(), 'theme.wav', {
      kind: 'audio',
      inputName: 'theme.wav',
      outputFormat: 'mp3',
      bitrate: 192,
    });
    expect(result.type).toBe('audio/mpeg');
    expect(result.size).toBeGreaterThan(0);
    ffmpeg.terminate();
  }, 120_000);
});
