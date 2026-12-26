export type MediaKind = 'image' | 'video' | 'audio';

export interface FormatOption {
  value: string;
  label: string;
  mime: string;
}

const mimeTypes: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  bmp: 'image/bmp',
  tiff: 'image/tiff',
  gif: 'image/gif',
  apng: 'image/apng',
  ppm: 'image/x-portable-pixmap',
  pgm: 'image/x-portable-graymap',
  pbm: 'image/x-portable-bitmap',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
  ts: 'video/mp2t',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  flac: 'audio/flac',
  opus: 'audio/ogg',
  aac: 'audio/aac',
  wma: 'audio/x-ms-wma',
};

const formatOptions: Record<MediaKind, readonly FormatOption[]> = {
  image: [
    { value: 'png', label: 'PNG', mime: 'image/png' },
    { value: 'jpg', label: 'JPEG', mime: 'image/jpeg' },
    { value: 'webp', label: 'WEBP', mime: 'image/webp' },
    { value: 'bmp', label: 'BMP', mime: 'image/bmp' },
    { value: 'tiff', label: 'TIFF', mime: 'image/tiff' },
    { value: 'gif', label: 'GIF', mime: 'image/gif' },
    { value: 'apng', label: 'APNG', mime: 'image/apng' },
    { value: 'ppm', label: 'PPM', mime: 'image/x-portable-pixmap' },
    { value: 'pgm', label: 'PGM', mime: 'image/x-portable-graymap' },
    { value: 'pbm', label: 'PBM', mime: 'image/x-portable-bitmap' },
  ],
  video: [
    { value: 'mp4', label: 'MP4', mime: 'video/mp4' },
    { value: 'webm', label: 'WebM', mime: 'video/webm' },
    { value: 'mkv', label: 'MKV', mime: 'video/x-matroska' },
    { value: 'mov', label: 'MOV', mime: 'video/quicktime' },
    { value: 'avi', label: 'AVI', mime: 'video/x-msvideo' },
    { value: 'ts', label: 'MPEG-TS', mime: 'video/mp2t' },
  ],
  audio: [
    { value: 'mp3', label: 'MP3', mime: 'audio/mpeg' },
    { value: 'wav', label: 'WAV', mime: 'audio/wav' },
    { value: 'm4a', label: 'M4A', mime: 'audio/mp4' },
    { value: 'ogg', label: 'OGG', mime: 'audio/ogg' },
    { value: 'flac', label: 'FLAC', mime: 'audio/flac' },
    { value: 'opus', label: 'OPUS', mime: 'audio/ogg' },
    { value: 'aac', label: 'AAC', mime: 'audio/aac' },
    { value: 'wma', label: 'WMA', mime: 'audio/x-ms-wma' },
  ],
};

export function getFormatOptions(kind: MediaKind): readonly FormatOption[] {
  return formatOptions[kind];
}

export function getMimeType(format: string): string {
  return mimeTypes[format] ?? 'application/octet-stream';
}

const extensionKinds: Record<string, MediaKind> = {
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', bmp: 'image', tiff: 'image', gif: 'image', apng: 'image', ppm: 'image', pgm: 'image', pbm: 'image',
  mp4: 'video', mov: 'video', webm: 'video', mkv: 'video', avi: 'video', ts: 'video',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio', flac: 'audio', aac: 'audio', opus: 'audio', wma: 'audio',
};

export function detectMediaKind(inputName: string, mimeType: string): MediaKind | null {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  const extension = inputName.split('.').pop()?.toLowerCase() ?? '';
  return extensionKinds[extension] ?? null;
}

export interface ImageConversionRequest {
  kind: 'image';
  inputName: string;
  outputFormat: 'png' | 'jpg' | 'webp' | 'bmp' | 'tiff' | 'gif' | 'apng' | 'ppm' | 'pgm' | 'pbm';
  upscale: 1 | 2 | 4;
  jpegQuality?: 'high' | 'medium' | 'low';
}

export interface VideoConversionRequest {
  kind: 'video';
  inputName: string;
  outputFormat: 'mp4' | 'webm' | 'mkv' | 'mov' | 'avi' | 'ts';
  crf: number;
}

export interface AudioConversionRequest {
  kind: 'audio';
  inputName: string;
  outputFormat: 'mp3' | 'wav' | 'm4a' | 'ogg' | 'flac' | 'opus' | 'aac' | 'wma';
  bitrate: number;
  channels?: 1 | 2;
}

export type ConversionRequest = ImageConversionRequest | VideoConversionRequest | AudioConversionRequest;

const imageCodecs = {
  png: 'png',
  jpg: 'mjpeg',
  webp: 'libwebp',
  bmp: 'bmp',
  tiff: 'tiff',
  gif: 'gif',
  apng: 'apng',
  ppm: 'ppm',
  pgm: 'pgm',
  pbm: 'pbm',
} as const;

const jpegQuantizers = {
  high: '2',
  medium: '5',
  low: '10',
} as const;

function outputName(inputName: string, format: string): string {
  const base = inputName.replace(/\.[^.]+$/, '');
  return `${base}-converted.${format}`;
}

export function buildFfmpegArgs(request: ConversionRequest): string[] {
  if (request.kind === 'video') {
    if (request.outputFormat === 'webm') {
      return [
        '-i', request.inputName,
        '-c:v', 'libvpx-vp9',
        '-crf', String(request.crf),
        '-b:v', '0',
        '-c:a', 'libvorbis',
        '-q:a', '4',
        outputName(request.inputName, request.outputFormat),
      ];
    }
    if (request.outputFormat === 'avi') {
      return [
        '-i', request.inputName,
        '-c:v', 'mpeg4',
        '-c:a', 'libmp3lame',
        outputName(request.inputName, request.outputFormat),
      ];
    }
    const args = [
      '-i', request.inputName,
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', String(request.crf),
      '-c:a', 'aac',
      '-b:a', '128k',
    ];
    if (request.outputFormat === 'ts') args.push('-f', 'mpegts');
    args.push(outputName(request.inputName, request.outputFormat));
    return args;
  }

  if (request.kind === 'audio') {
    const args = ['-i', request.inputName];
    switch (request.outputFormat) {
      case 'mp3':
        args.push('-c:a', 'libmp3lame', '-b:a', `${request.bitrate}k`);
        break;
      case 'wav':
        args.push('-c:a', 'pcm_s16le');
        break;
      case 'm4a':
        args.push('-c:a', 'aac', '-b:a', `${request.bitrate}k`);
        break;
      case 'ogg':
        args.push('-c:a', 'libvorbis', '-b:a', `${request.bitrate}k`);
        break;
      case 'flac':
        args.push('-c:a', 'flac');
        break;
      case 'opus':
        args.push('-c:a', 'libopus', '-b:a', `${request.bitrate}k`, '-f', 'opus');
        break;
      case 'aac':
        args.push('-c:a', 'aac', '-b:a', `${request.bitrate}k`, '-f', 'adts');
        break;
      case 'wma':
        args.push('-c:a', 'wmav2', '-b:a', `${request.bitrate}k`, '-f', 'asf');
        break;
    }
    if (request.channels) args.push('-ac', String(request.channels));
    args.push(outputName(request.inputName, request.outputFormat));
    return args;
  }

  const args = ['-i', request.inputName];
  if (request.upscale > 1) {
    args.push('-vf', `scale=iw*${request.upscale}:ih*${request.upscale}:flags=lanczos`);
  }
  args.push(
    '-frames:v', '1',
    '-update', '1',
    '-c:v', imageCodecs[request.outputFormat],
  );
  if (request.outputFormat === 'jpg' && request.jpegQuality) {
    args.push('-qscale:v', jpegQuantizers[request.jpegQuality]);
  }
  args.push(outputName(request.inputName, request.outputFormat));
  return args;
}
