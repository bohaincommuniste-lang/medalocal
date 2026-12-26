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
const code = await ffmpeg.exec(['-hide_banner', '-encoders']);
const lines = logs.join('\n').split('\n').filter((line) =>
  /libx264|libvpx|libmp3lame|libvorbis|libwebp|av1|bmp|gif|tiff|png|mjpeg|pcm_s16le|aac/.test(line),
);
console.log('exit', code);
console.log(lines.join('\n'));
ffmpeg.terminate();
