import { FFmpeg } from '@ffmpeg/ffmpeg';
import { pathToFileURL } from 'node:url';

const root = '/mnt/D/Source/vibe/media-app/node_modules/@ffmpeg/core/dist/esm';
const ffmpeg = new FFmpeg();
const logs = [];
ffmpeg.on('log', ({ message }) => logs.push(message));
await ffmpeg.load({
  coreURL: pathToFileURL(`${root}/ffmpeg-core.js`).href,
  wasmURL: pathToFileURL(`${root}/ffmpeg-core.wasm`).href,
});
for (const [label, args, pattern] of [
  ['encoders', ['-hide_banner', '-encoders'], /apng|png|mjpeg|libwebp|bmp|tiff|gif|ppm|pgm|pbm|pnm|xwd|libx264|libvpx|mpeg4|aac|libvorbis|libmp3lame|pcm_s|libopus|flac|wma/i],
  ['muxers', ['-hide_banner', '-muxers'], /mp4|matroska|webm|avi|mov|mpegts|adts|ogg|flac|mp3|wav/i],
]) {
  logs.length = 0;
  const code = await ffmpeg.exec(args);
  const lines = logs.join('\n').split('\n').filter((line) => pattern.test(line));
  console.log(`\n${label} (exit ${code})`);
  console.log(lines.join('\n'));
}
ffmpeg.terminate();
