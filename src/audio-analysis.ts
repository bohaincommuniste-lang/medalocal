export interface AudioLevelPoint {
  time: number;
  rms: number;
  decibels: number;
}

export interface AudioMetadata {
  duration: number;
  sampleRate: number;
  channels: number;
}

export interface AudioAnalysis {
  buffer: AudioBuffer;
  levels: AudioLevelPoint[];
  metadata: AudioMetadata;
}

export function computeLevelEnvelope(
  channels: Float32Array[],
  sampleRate: number,
  buckets = 240,
): AudioLevelPoint[] {
  const length = channels[0]?.length ?? 0;
  if (!length || !channels.length) return [];
  const bucketCount = Math.max(1, Math.min(buckets, length));
  const levels: AudioLevelPoint[] = [];
  for (let bucket = 0; bucket < bucketCount; bucket += 1) {
    const start = Math.floor((bucket * length) / bucketCount);
    const end = Math.max(start + 1, Math.floor(((bucket + 1) * length) / bucketCount));
    let sumSquares = 0;
    let samples = 0;
    for (const channel of channels) {
      const step = Math.max(1, Math.floor((end - start) / 256));
      for (let index = start; index < end; index += step) {
        const sample = channel[index] ?? 0;
        sumSquares += sample * sample;
        samples += 1;
      }
    }
    const rms = samples ? Math.sqrt(sumSquares / samples) : 0;
    levels.push({
      time: ((start + end) / 2) / sampleRate,
      rms,
      decibels: rms > 0 ? 20 * Math.log10(rms) : -60,
    });
  }
  return levels;
}

export function formatAudioMetadata(metadata: AudioMetadata): string {
  const duration = metadata.duration.toFixed(1).replace('.', ',');
  const sampleRate = (metadata.sampleRate / 1000).toFixed(1).replace('.', ',');
  const channels = metadata.channels === 1 ? 'Mono' : metadata.channels === 2 ? 'Stéréo' : `${metadata.channels} canaux`;
  return `${duration} s · ${sampleRate} kHz · ${channels}`;
}

export async function analyzeAudio(blob: Blob): Promise<AudioAnalysis> {
  const context = new AudioContext();
  try {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
    const levels = computeLevelEnvelope(channels, buffer.sampleRate);
    return {
      buffer,
      levels,
      metadata: {
        duration: buffer.duration,
        sampleRate: buffer.sampleRate,
        channels: buffer.numberOfChannels,
      },
    };
  } finally {
    await context.close();
  }
}
