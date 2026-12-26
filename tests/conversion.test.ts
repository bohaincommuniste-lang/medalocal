import { describe, expect, it } from 'vitest';
import { buildFfmpegArgs, detectMediaKind, getFormatOptions, getMimeType } from '../src/conversion';

describe('buildFfmpegArgs', () => {
  it('builds an image conversion with 2x upscaling', () => {
    expect(buildFfmpegArgs({
      kind: 'image',
      inputName: 'photo.png',
      outputFormat: 'webp',
      upscale: 2,
    })).toEqual([
      '-i', 'photo.png',
      '-vf', 'scale=iw*2:ih*2:flags=lanczos',
      '-frames:v', '1',
      '-update', '1',
      '-c:v', 'libwebp',
      'photo-converted.webp',
    ]);
  });

  it('builds an MP4 video compression command', () => {
    expect(buildFfmpegArgs({
      kind: 'video',
      inputName: 'clip.mov',
      outputFormat: 'mp4',
      crf: 28,
    })).toEqual([
      '-i', 'clip.mov',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '28',
      '-c:a', 'aac',
      '-b:a', '128k',
      'clip-converted.mp4',
    ]);
  });

  it('builds a WebM video compression command', () => {
    expect(buildFfmpegArgs({
      kind: 'video',
      inputName: 'clip.mov',
      outputFormat: 'webm',
      crf: 32,
    })).toEqual([
      '-i', 'clip.mov',
      '-c:v', 'libvpx-vp9',
      '-crf', '32',
      '-b:v', '0',
      '-c:a', 'libvorbis',
      '-q:a', '4',
      'clip-converted.webm',
    ]);
  });

  it('builds an MP3 audio conversion command', () => {
    expect(buildFfmpegArgs({
      kind: 'audio',
      inputName: 'theme.wav',
      outputFormat: 'mp3',
      bitrate: 192,
    })).toEqual([
      '-i', 'theme.wav',
      '-c:a', 'libmp3lame',
      '-b:a', '192k',
      'theme-converted.mp3',
    ]);
  });

  it('builds a WAV audio conversion command', () => {
    expect(buildFfmpegArgs({
      kind: 'audio',
      inputName: 'theme.mp3',
      outputFormat: 'wav',
      bitrate: 192,
    })).toEqual([
      '-i', 'theme.mp3',
      '-c:a', 'pcm_s16le',
      'theme-converted.wav',
    ]);
  });

  it('builds an M4A audio conversion command', () => {
    expect(buildFfmpegArgs({
      kind: 'audio',
      inputName: 'theme.wav',
      outputFormat: 'm4a',
      bitrate: 192,
    })).toEqual([
      '-i', 'theme.wav',
      '-c:a', 'aac',
      '-b:a', '192k',
      'theme-converted.m4a',
    ]);
  });

  it('builds an OGG audio conversion command', () => {
    expect(buildFfmpegArgs({
      kind: 'audio',
      inputName: 'theme.wav',
      outputFormat: 'ogg',
      bitrate: 192,
    })).toEqual([
      '-i', 'theme.wav',
      '-c:a', 'libvorbis',
      '-b:a', '192k',
      'theme-converted.ogg',
    ]);
  });
  it('adds a high-quality JPEG quantizer', () => {
    expect(buildFfmpegArgs({
      kind: 'image',
      inputName: 'photo.png',
      outputFormat: 'jpg',
      upscale: 1,
      jpegQuality: 'high',
    })).toEqual([
      '-i', 'photo.png',
      '-frames:v', '1',
      '-update', '1',
      '-c:v', 'mjpeg',
      '-qscale:v', '2',
      'photo-converted.jpg',
    ]);
  });

  it('applies the selected audio channel count', () => {
    expect(buildFfmpegArgs({
      kind: 'audio',
      inputName: 'theme.wav',
      outputFormat: 'mp3',
      bitrate: 192,
      channels: 1,
    })).toEqual([
      '-i', 'theme.wav',
      '-c:a', 'libmp3lame',
      '-b:a', '192k',
      '-ac', '1',
      'theme-converted.mp3',
    ]);
    expect(buildFfmpegArgs({
      kind: 'audio',
      inputName: 'theme.wav',
      outputFormat: 'mp3',
      bitrate: 192,
      channels: 2,
    })).toEqual([
      '-i', 'theme.wav',
      '-c:a', 'libmp3lame',
      '-b:a', '192k',
      '-ac', '2',
      'theme-converted.mp3',
    ]);
  });
  it('supports additional image encoders', () => {
    for (const [format, codec] of [['apng', 'apng'], ['ppm', 'ppm'], ['pgm', 'pgm'], ['pbm', 'pbm']] as const) {
      expect(buildFfmpegArgs({
        kind: 'image',
        inputName: 'photo.png',
        outputFormat: format,
        upscale: 1,
      })).toEqual([
        '-i', 'photo.png',
        '-frames:v', '1',
        '-update', '1',
        '-c:v', codec,
        `photo-converted.${format}`,
      ]);
    }
  });

  it('supports additional video containers', () => {
    expect(buildFfmpegArgs({
      kind: 'video', inputName: 'clip.mov', outputFormat: 'mkv', crf: 28,
    })).toEqual([
      '-i', 'clip.mov', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28',
      '-c:a', 'aac', '-b:a', '128k', 'clip-converted.mkv',
    ]);
    expect(buildFfmpegArgs({
      kind: 'video', inputName: 'clip.mov', outputFormat: 'avi', crf: 28,
    })).toEqual([
      '-i', 'clip.mov', '-c:v', 'mpeg4', '-c:a', 'libmp3lame', 'clip-converted.avi',
    ]);
    expect(buildFfmpegArgs({
      kind: 'video', inputName: 'clip.mp4', outputFormat: 'ts', crf: 28,
    })).toEqual([
      '-i', 'clip.mp4', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28',
      '-c:a', 'aac', '-b:a', '128k', '-f', 'mpegts', 'clip-converted.ts',
    ]);
  });

  it('supports additional audio encoders', () => {
    expect(buildFfmpegArgs({
      kind: 'audio', inputName: 'theme.wav', outputFormat: 'flac', bitrate: 192,
    })).toEqual(['-i', 'theme.wav', '-c:a', 'flac', 'theme-converted.flac']);
    expect(buildFfmpegArgs({
      kind: 'audio', inputName: 'theme.wav', outputFormat: 'opus', bitrate: 192,
    })).toEqual([
      '-i', 'theme.wav', '-c:a', 'libopus', '-b:a', '192k', '-f', 'opus', 'theme-converted.opus',
    ]);
    expect(buildFfmpegArgs({
      kind: 'audio', inputName: 'theme.wav', outputFormat: 'aac', bitrate: 192,
    })).toEqual([
      '-i', 'theme.wav', '-c:a', 'aac', '-b:a', '192k', '-f', 'adts', 'theme-converted.aac',
    ]);
    expect(buildFfmpegArgs({
      kind: 'audio', inputName: 'theme.wav', outputFormat: 'wma', bitrate: 192,
    })).toEqual([
      '-i', 'theme.wav', '-c:a', 'wmav2', '-b:a', '192k', '-f', 'asf', 'theme-converted.wma',
    ]);
  });
});

describe('format metadata', () => {
  it('lists the supported image formats', () => {
    expect(getFormatOptions('image').map((option) => option.value)).toEqual([
      'png', 'jpg', 'webp', 'bmp', 'tiff', 'gif', 'apng', 'ppm', 'pgm', 'pbm',
    ]);
  });

  it('lists the additional video and audio formats', () => {
    expect(getFormatOptions('video').map((option) => option.value)).toEqual([
      'mp4', 'webm', 'mkv', 'mov', 'avi', 'ts',
    ]);
    expect(getFormatOptions('audio').map((option) => option.value)).toEqual([
      'mp3', 'wav', 'm4a', 'ogg', 'flac', 'opus', 'aac', 'wma',
    ]);
  });

  it('provides the MIME type for a video output', () => {
    expect(getMimeType('mp4')).toBe('video/mp4');
  });
});

describe('detectMediaKind', () => {
  it('detects a video from its MIME type', () => {
    expect(detectMediaKind('clip.mov', 'video/quicktime')).toBe('video');
  });

  it('detects audio from its file extension', () => {
    expect(detectMediaKind('theme.wav', '')).toBe('audio');
  });
});
