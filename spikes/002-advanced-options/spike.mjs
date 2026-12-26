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
for (const encoder of ['mjpeg', 'libwebp', 'libmp3lame']) {
  logs.length = 0;
  const code = await ffmpeg.exec(['-hide_banner', '-h', `encoder=${encoder}`]);
  const relevant = logs.join('\n').split('\n').filter((line) =>
    /qscale|q:v|quality|channels|ac |bit_rate|compression_level/.test(line),
  );
  console.log(`\n${encoder} (exit ${code})`);
  if (encoder === 'mjpeg') console.log(logs.join('\n'));
  console.log(relevant.join('\n'));
}
logs.length = 0;
await ffmpeg.exec(['-hide_banner', '-h', 'full']);
const fullRelevant = logs.join('\n').split('\n').filter((line) => /qscale|q:v|channels|channel_layout/.test(line));
console.log('\nfull help (filtré)');
console.log(fullRelevant.join('\n'));
ffmpeg.terminate();
