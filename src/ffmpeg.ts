import type { FFmpeg } from '@ffmpeg/ffmpeg';
import { buildFfmpegArgs, getMimeType, type ConversionRequest } from './conversion';

export async function loadFfmpeg(
  ffmpeg: FFmpeg,
  coreURL: string,
  wasmURL: string,
): Promise<void> {
  if (ffmpeg.loaded) return;
  await ffmpeg.load({ coreURL, wasmURL });
}

export async function convertWithFfmpeg(
  ffmpeg: FFmpeg,
  data: Uint8Array,
  inputName: string,
  request: ConversionRequest,
): Promise<Blob> {
  const safeInputName = inputName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const safeRequest = { ...request, inputName: safeInputName } as ConversionRequest;
  const args = buildFfmpegArgs(safeRequest);
  const outputName = args[args.length - 1];

  try {
    await ffmpeg.writeFile(safeInputName, data);
    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      throw new Error(`FFmpeg a échoué avec le code ${exitCode}`);
    }
    const output = await ffmpeg.readFile(outputName) as Uint8Array;
    return new Blob([output.buffer as ArrayBuffer], {
      type: getMimeType(request.outputFormat),
    });
  } finally {
    await Promise.allSettled([
      ffmpeg.deleteFile(safeInputName),
      ffmpeg.deleteFile(outputName),
    ]);
  }
}

export async function transcodeVideoForPreview(
  ffmpeg: FFmpeg,
  data: Uint8Array,
  inputName: string,
): Promise<Blob> {
  const safeInputName = inputName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const outputName = `${safeInputName}-preview.webm`;
  const args = [
    '-i', safeInputName,
    '-c:v', 'libvpx-vp9',
    '-deadline', 'realtime',
    '-cpu-used', '8',
    '-crf', '32',
    '-b:v', '0',
    '-c:a', 'libvorbis',
    outputName,
  ];

  try {
    await ffmpeg.writeFile(safeInputName, data);
    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      throw new Error(`FFmpeg a échoué avec le code ${exitCode}`);
    }
    const output = await ffmpeg.readFile(outputName) as Uint8Array;
    return new Blob([output.buffer as ArrayBuffer], { type: 'video/webm' });
  } finally {
    await Promise.allSettled([
      ffmpeg.deleteFile(safeInputName),
      ffmpeg.deleteFile(outputName),
    ]);
  }
}

export async function extractVideoFirstFrame(
  ffmpeg: FFmpeg,
  data: Uint8Array,
  inputName: string,
): Promise<Blob> {
  const safeInputName = inputName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const outputName = `${safeInputName}-poster.png`;
  const args = ['-i', safeInputName, '-an', '-frames:v', '1', '-update', '1', outputName];

  try {
    await ffmpeg.writeFile(safeInputName, data);
    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      throw new Error(`FFmpeg a échoué avec le code ${exitCode}`);
    }
    const output = await ffmpeg.readFile(outputName) as Uint8Array;
    return new Blob([output.buffer as ArrayBuffer], { type: 'image/png' });
  } finally {
    await Promise.allSettled([
      ffmpeg.deleteFile(safeInputName),
      ffmpeg.deleteFile(outputName),
    ]);
  }
}
