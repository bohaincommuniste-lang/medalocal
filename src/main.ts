import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';
import { AiClient } from './ai';
import { analyzeAudio, formatAudioMetadata, type AudioAnalysis, type AudioLevelPoint } from './audio-analysis';
import {
  detectMediaKind,
  getFormatOptions,
  type AudioConversionRequest,
  type ConversionRequest,
  type ImageConversionRequest,
  type MediaKind,
  type VideoConversionRequest,
} from './conversion';
import { convertWithFfmpeg, extractVideoFirstFrame, loadFfmpeg, transcodeVideoForPreview } from './ffmpeg';
import { formatImageMetadata, inspectImage, type ImageMetadata } from './image-inspector';

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Élément introuvable : ${id}`);
  return element as T;
}

const fileInput = byId<HTMLInputElement>('media-file');
const importButton = byId<HTMLButtonElement>('import-button');
const dropzone = byId<HTMLElement>('dropzone');
const fileLabel = byId<HTMLElement>('file-label');
const fileHelp = byId<HTMLElement>('file-help');
const outputFormat = byId<HTMLSelectElement>('output-format');
const upscale = byId<HTMLSelectElement>('upscale');
const crf = byId<HTMLInputElement>('crf');
const crfValue = byId<HTMLElement>('crf-value');
const audioBitrate = byId<HTMLSelectElement>('audio-bitrate');
const audioBitrateOption = audioBitrate.parentElement as HTMLElement;
const advancedOptions = byId<HTMLElement>('advanced-options');
const advancedImage = byId<HTMLElement>('advanced-image');
const jpegQuality = byId<HTMLSelectElement>('jpeg-quality');
const audioChannels = byId<HTMLSelectElement>('audio-channels');
const imageOptions = byId<HTMLElement>('image-options');
const videoOptions = byId<HTMLElement>('video-options');
const audioOptions = byId<HTMLElement>('audio-options');
const backgroundButton = byId<HTMLButtonElement>('background-button');
const convertButton = byId<HTMLButtonElement>('convert-button');
const status = byId<HTMLElement>('conversion-status');
const progressTrack = byId<HTMLElement>('progress-track');
const progressBar = byId<HTMLElement>('progress-bar');
const resultPanel = byId<HTMLElement>('result-panel');
const downloadLink = byId<HTMLAnchorElement>('download-link');
const resultSize = byId<HTMLElement>('result-size');
const previewFileName = byId<HTMLElement>('preview-file-name');
const previewFileBadge = byId<HTMLElement>('preview-file-badge');
const previewStatus = byId<HTMLElement>('preview-status');
const comparisonStage = byId<HTMLElement>('comparison-stage');
const beforeImage = byId<HTMLImageElement>('before-image');
const afterImage = byId<HTMLImageElement>('after-image');
const comparisonHandle = byId<HTMLElement>('comparison-handle');
const comparisonControls = byId<HTMLElement>('comparison-controls');
const comparisonSlider = byId<HTMLInputElement>('comparison-slider');
const comparisonValue = byId<HTMLOutputElement>('comparison-value');
const imageMetadata = byId<HTMLElement>('image-metadata');
const originalInfo = byId<HTMLElement>('original-info');
const resultMetadata = byId<HTMLElement>('result-metadata');
const resultInfo = byId<HTMLElement>('result-info');
const previewPlaceholder = byId<HTMLElement>('preview-placeholder');
const audioPreview = byId<HTMLElement>('audio-preview');
const videoPreview = byId<HTMLElement>('video-preview');
const videoPreviewPlayer = byId<HTMLVideoElement>('video-preview-player');
const videoPreviewInfo = byId<HTMLElement>('video-preview-info');
const audioLevelCanvas = byId<HTMLCanvasElement>('audio-level-canvas');
const audioPreviewPlayer = byId<HTMLAudioElement>('audio-preview-player');
const audioPreviewInfo = byId<HTMLElement>('audio-preview-info');
const kindButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-kind]'));

const ffmpeg = new FFmpeg();
const ai = new AiClient((message) => setStatus(message));
let currentKind: MediaKind = 'image';
let currentFile: File | null = null;
let imageSource: { blob: Blob; name: string } | null = null;
let originalUrl: string | null = null;
let resultUrl: string | null = null;
let originalMetadata: ImageMetadata | null = null;
let audioPreviewUrl: string | null = null;
let videoPreviewUrl: string | null = null;
let videoPosterUrl: string | null = null;
let audioAnalysis: AudioAnalysis | null = null;
let audioLevels: AudioLevelPoint[] = [];
let selectionVersion = 0;
let metadataPending = false;
let loadingPromise: Promise<void> | null = null;
let busy = false;
let lastLog = '';

ffmpeg.on('log', ({ message }) => {
  lastLog = message;
});
ffmpeg.on('progress', ({ progress }) => {
  if (!busy) return;
  const percentage = Math.max(0, Math.min(100, Math.round(progress * 100)));
  progressBar.style.width = `${percentage}%`;
});

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  const units = ['Ko', 'Mo', 'Go'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unit]}`;
}

function setStatus(message: string): void {
  status.textContent = message;
  previewStatus.textContent = message;
}

function renderFormats(kind: MediaKind): void {
  const options = getFormatOptions(kind);
  outputFormat.replaceChildren();
  for (const option of options) {
    const node = document.createElement('option');
    node.value = option.value;
    node.textContent = option.label;
    outputFormat.append(node);
  }
  outputFormat.value = options[0]?.value ?? '';
}

function updateAdvancedOptions(): void {
  const showJpeg = currentKind === 'image' && outputFormat.value === 'jpg';
  advancedOptions.hidden = !showJpeg;
  advancedImage.hidden = !showJpeg;
}

function updateAudioOptions(): void {
  const lossless = outputFormat.value === 'wav' || outputFormat.value === 'flac';
  audioBitrateOption.hidden = lossless;
}

function updateConversionButtons(): void {
  convertButton.disabled = busy || metadataPending || !currentFile;
  backgroundButton.disabled = busy || metadataPending || !currentFile || currentKind !== 'image';
}

function updateKind(kind: MediaKind): void {
  currentKind = kind;
  for (const button of kindButtons) {
    button.classList.toggle('is-selected', button.dataset.kind === kind);
  }
  imageOptions.hidden = kind !== 'image';
  videoOptions.hidden = kind !== 'video';
  audioOptions.hidden = kind !== 'audio';
  backgroundButton.hidden = kind !== 'image';
  renderFormats(kind);
  updateAdvancedOptions();
  updateAudioOptions();
  updateConversionButtons();
}

async function inspectWithFallback(blob: Blob, inputName: string): Promise<ImageMetadata> {
  try {
    return await inspectImage(blob);
  } catch {
    await ensureFfmpegLoaded();
    const request: ImageConversionRequest = {
      kind: 'image',
      inputName,
      outputFormat: 'png',
      upscale: 1,
    };
    const png = await convertWithFfmpeg(ffmpeg, new Uint8Array(await blob.arrayBuffer()), inputName, request);
    return inspectImage(png);
  }
}

function updateComparisonSlider(value: number): void {
  const position = Math.round(Math.max(0, Math.min(100, Number(value) || 0)));
  comparisonSlider.value = String(position);
  comparisonValue.textContent = `${position} %`;
  beforeImage.style.clipPath = `inset(0 ${100 - position}% 0 0)`;
  afterImage.style.clipPath = `inset(0 0 0 ${position}%)`;
  comparisonHandle.style.left = `${position}%`;
}

async function analyzeAudioWithFallback(blob: Blob, inputName: string): Promise<{ analysis: AudioAnalysis; playbackBlob: Blob }> {
  try {
    const analysis = await analyzeAudio(blob);
    return { analysis, playbackBlob: blob };
  } catch {
    await ensureFfmpegLoaded();
    const request: AudioConversionRequest = {
      kind: 'audio',
      inputName,
      outputFormat: 'wav',
      bitrate: 128,
    };
    const wav = await convertWithFfmpeg(ffmpeg, new Uint8Array(await blob.arrayBuffer()), inputName, request);
    const analysis = await analyzeAudio(wav);
    return { analysis, playbackBlob: wav };
  }
}

function drawAudioLevels(): void {
  if (audioPreview.hidden || !audioAnalysis) return;
  const bounds = audioLevelCanvas.getBoundingClientRect();
  if (bounds.width < 1 || bounds.height < 1) return;
  const ratio = window.devicePixelRatio || 1;
  audioLevelCanvas.width = Math.round(bounds.width * ratio);
  audioLevelCanvas.height = Math.round(bounds.height * ratio);
  const context = audioLevelCanvas.getContext('2d');
  if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, bounds.width, bounds.height);
  context.fillStyle = '#303247';
  context.fillRect(0, 0, bounds.width, bounds.height);
  const left = 12;
  const right = 12;
  const top = 10;
  const bottom = 22;
  const graphWidth = bounds.width - left - right;
  const graphHeight = bounds.height - top - bottom;
  context.strokeStyle = '#444761';
  context.lineWidth = 1;
  for (let line = 0; line <= 3; line += 1) {
    const y = top + (graphHeight * line) / 3;
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(bounds.width - right, y);
    context.stroke();
  }
  const levels = audioLevels;
  if (!levels.length) {
    context.fillStyle = '#C9CCDF';
    context.font = '11px Work Sans, sans-serif';
    context.fillText('Audio indisponible', left, top + 20);
    return;
  }
  const denominator = Math.max(1, levels.length - 1);
  const points = levels.map((point, index) => {
    const x = left + (index / denominator) * graphWidth;
    const decibels = Math.max(-60, Math.min(0, point.decibels));
    const y = top + graphHeight - ((decibels + 60) / 60) * graphHeight;
    return { x, y };
  });
  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.lineTo(points[points.length - 1].x, top + graphHeight);
  context.lineTo(points[0].x, top + graphHeight);
  context.closePath();
  context.fillStyle = 'rgba(53, 208, 186, 0.18)';
  context.fill();
  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.strokeStyle = '#35D0BA';
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = '#C9CCDF';
  context.font = '10px Work Sans, sans-serif';
  context.fillText('0 s', left, bounds.height - 6);
  context.textAlign = 'right';
  context.fillText(`${audioAnalysis.metadata.duration.toFixed(1).replace('.', ',')} s`, bounds.width - right, bounds.height - 6);
  context.textAlign = 'start';
}

function clearResult(): void {
  resultPanel.hidden = true;
  if (resultUrl) {
    URL.revokeObjectURL(resultUrl);
    resultUrl = null;
  }
  downloadLink.href = '#';
  beforeImage.style.clipPath = 'none';
  afterImage.removeAttribute('src');
  afterImage.style.clipPath = 'none';
  afterImage.hidden = true;
  comparisonHandle.hidden = true;
  comparisonControls.hidden = true;
  resultMetadata.hidden = true;
  resultInfo.textContent = '—';
}

function clearPreview(): void {
  if (originalUrl) URL.revokeObjectURL(originalUrl);
  originalUrl = null;
  if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
  audioPreviewUrl = null;
  audioPreviewPlayer.pause();
  audioPreviewPlayer.removeAttribute('src');
  audioPreviewPlayer.load();
  videoPreviewPlayer.pause();
  videoPreviewPlayer.removeAttribute('src');
  videoPreviewPlayer.removeAttribute('poster');
  videoPreviewPlayer.load();
  if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
  videoPreviewUrl = null;
  if (videoPosterUrl) URL.revokeObjectURL(videoPosterUrl);
  videoPosterUrl = null;
  videoPreview.hidden = true;
  videoPreviewInfo.textContent = 'Préparation de l’aperçu vidéo…';
  audioPreview.hidden = true;
  audioPreviewInfo.textContent = 'Analyse audio…';
  audioAnalysis = null;
  audioLevels = [];
  beforeImage.removeAttribute('src');
  comparisonStage.hidden = true;
  imageMetadata.hidden = true;
  originalInfo.textContent = '—';
  originalMetadata = null;
  previewPlaceholder.hidden = false;
  previewPlaceholder.textContent = 'Déposez un média pour voir son aperçu.';
}

async function selectFile(file: File): Promise<void> {
  if (busy) return;
  const version = ++selectionVersion;
  currentFile = file;
  imageSource = null;
  const detectedKind = detectMediaKind(file.name, file.type);
  if (detectedKind) updateKind(detectedKind);
  updateAdvancedOptions();
  updateAudioOptions();
  fileLabel.textContent = file.name;
  fileHelp.textContent = `${formatBytes(file.size)} · prêt à convertir`;
  previewFileName.textContent = file.name;
  previewFileBadge.textContent = currentKind === 'image' ? 'Image' : currentKind === 'video' ? 'Vidéo' : 'Son';
  clearResult();
  clearPreview();
  metadataPending = currentKind === 'image' || currentKind === 'audio' || currentKind === 'video';
  if (currentKind === 'image') {
    originalUrl = URL.createObjectURL(file);
    beforeImage.src = originalUrl;
    comparisonStage.hidden = false;
    previewPlaceholder.hidden = true;
    imageMetadata.hidden = false;
    originalInfo.textContent = 'Analyse…';
  } else if (currentKind === 'audio') {
    comparisonStage.hidden = true;
    imageMetadata.hidden = true;
    audioPreview.hidden = false;
    previewPlaceholder.hidden = true;
    audioPreviewUrl = URL.createObjectURL(file);
    audioPreviewPlayer.src = audioPreviewUrl;
    audioPreviewPlayer.load();
    audioPreviewInfo.textContent = 'Analyse audio…';
  } else {
    metadataPending = true;
    comparisonStage.hidden = true;
    imageMetadata.hidden = true;
    videoPreview.hidden = false;
    previewPlaceholder.hidden = true;
    videoPreviewInfo.textContent = 'Préparation de l’aperçu vidéo…';
  }
  updateConversionButtons();
  setStatus('Média prêt. Choisissez un format et lancez la conversion.');
  if (currentKind === 'audio') {
    try {
      const result = await analyzeAudioWithFallback(file, file.name);
      if (version !== selectionVersion || currentFile !== file) return;
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      audioPreviewUrl = URL.createObjectURL(result.playbackBlob);
      audioPreviewPlayer.src = audioPreviewUrl;
      audioPreviewPlayer.load();
      audioAnalysis = result.analysis;
      audioLevels = result.analysis.levels;
      audioPreviewInfo.textContent = `${formatAudioMetadata(result.analysis.metadata)} · niveau RMS`;
      drawAudioLevels();
    } catch (error) {
      if (version === selectionVersion && currentFile === file) audioPreviewInfo.textContent = 'Audio indisponible';
      console.error(error);
    } finally {
      if (version === selectionVersion) {
        metadataPending = false;
        updateConversionButtons();
      }
    }
    return;
  }
  if (currentKind === 'video') {
    try {
      await ensureFfmpegLoaded();
      let poster: Blob | null = null;
      try {
        poster = await extractVideoFirstFrame(ffmpeg, new Uint8Array(await file.arrayBuffer()), file.name);
      } catch (posterError) {
        console.error(posterError);
      }
      if (poster && version === selectionVersion && currentFile === file) {
        if (videoPosterUrl) URL.revokeObjectURL(videoPosterUrl);
        videoPosterUrl = URL.createObjectURL(poster);
        videoPreviewPlayer.poster = videoPosterUrl;
      }
      const preview = await transcodeVideoForPreview(ffmpeg, new Uint8Array(await file.arrayBuffer()), file.name);
      if (version !== selectionVersion || currentFile !== file) return;
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
      videoPreviewUrl = URL.createObjectURL(preview);
      videoPreviewPlayer.src = videoPreviewUrl;
      videoPreviewPlayer.load();
      videoPreviewInfo.textContent = 'Aperçu vidéo prêt · utilisez les contrôles';
    } catch (error) {
      if (version === selectionVersion && currentFile === file) {
        if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
        videoPreviewUrl = URL.createObjectURL(file);
        videoPreviewPlayer.src = videoPreviewUrl;
        videoPreviewPlayer.load();
        videoPreviewInfo.textContent = 'Lecture du fichier original…';
      }
      console.error(error);
    } finally {
      if (version === selectionVersion) {
        metadataPending = false;
        updateConversionButtons();
      }
    }
    return;
  }
  if (currentKind !== 'image') return;
  try {
    const metadata = await inspectWithFallback(file, file.name);
    if (version !== selectionVersion || currentFile !== file) return;
    originalMetadata = metadata;
    originalInfo.textContent = formatImageMetadata(metadata);
  } catch (error) {
    if (version === selectionVersion && currentFile === file) originalInfo.textContent = 'Dimensions indisponibles';
    console.error(error);
  } finally {
    if (version === selectionVersion) {
      metadataPending = false;
      updateConversionButtons();
    }
  }
}

function openFilePicker(): void {
  fileInput.click();
}

function makeRequest(
  file: File,
  inputName = file.name,
  format = outputFormat.value,
  upscaleValue = Number(upscale.value),
): ConversionRequest {
  if (currentKind === 'image') {
    return {
      kind: 'image',
      inputName,
      outputFormat: format as ImageConversionRequest['outputFormat'],
      upscale: upscaleValue as 1 | 2 | 4,
      jpegQuality: jpegQuality.value as 'high' | 'medium' | 'low',
    };
  }
  if (currentKind === 'video') {
    return {
      kind: 'video',
      inputName,
      outputFormat: format as VideoConversionRequest['outputFormat'],
      crf: Number(crf.value),
    };
  }
  return {
    kind: 'audio',
    inputName,
    outputFormat: format as AudioConversionRequest['outputFormat'],
    bitrate: Number(audioBitrate.value),
    channels: Number(audioChannels.value) as 1 | 2,
  };
}

function outputName(inputName: string, format: string): string {
  const base = inputName.replace(/\.[^.]+$/, '');
  return `${base}-converted.${format}`;
}

async function ensureFfmpegLoaded(): Promise<void> {
  if (ffmpeg.loaded) return;
  if (!loadingPromise) {
    loadingPromise = (async () => {
      const coreBase = new URL('ffmpeg/', document.baseURI).href;
      const [coreURL, wasmURL] = await Promise.all([
        toBlobURL(`${coreBase}ffmpeg-core.js`, 'text/javascript'),
        toBlobURL(`${coreBase}ffmpeg-core.wasm`, 'application/wasm'),
      ]);
      await loadFfmpeg(ffmpeg, coreURL, wasmURL);
    })().catch((error) => {
      loadingPromise = null;
      throw error;
    });
  }
  await loadingPromise;
}

async function prepareImage(blob: Blob, inputName: string): Promise<Blob> {
  await ensureFfmpegLoaded();
  const request: ImageConversionRequest = {
    kind: 'image',
    inputName,
    outputFormat: 'png',
    upscale: 1,
  };
  return convertWithFfmpeg(ffmpeg, new Uint8Array(await blob.arrayBuffer()), inputName, request);
}

async function showResult(blob: Blob, downloadName: string, label: string): Promise<void> {
  const file = currentFile;
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  const url = URL.createObjectURL(blob);
  resultUrl = url;
  downloadLink.href = url;
  downloadLink.download = downloadName;
  resultSize.textContent = `${formatBytes(blob.size)} · ${label}`;
  resultPanel.hidden = false;
  progressBar.style.width = '100%';
  if (currentKind !== 'image' || !file || !originalUrl) return;
  afterImage.src = url;
  afterImage.hidden = false;
  comparisonHandle.hidden = false;
  comparisonControls.hidden = false;
  resultMetadata.hidden = false;
  resultInfo.textContent = 'Analyse…';
  updateComparisonSlider(50);
  try {
    const metadata = await inspectWithFallback(blob, downloadName);
    if (resultUrl !== url || currentFile !== file) return;
    resultInfo.textContent = formatImageMetadata(metadata);
    if (!originalMetadata) {
      const original = await inspectWithFallback(file, file.name);
      if (resultUrl !== url || currentFile !== file) return;
      originalMetadata = original;
      originalInfo.textContent = formatImageMetadata(original);
    }
  } catch (error) {
    if (resultUrl === url && currentFile === file) resultInfo.textContent = 'Dimensions indisponibles';
    console.error(error);
  }
}

function beginBusy(message: string): void {
  busy = true;
  convertButton.disabled = true;
  backgroundButton.disabled = true;
  clearResult();
  progressTrack.hidden = false;
  progressBar.style.width = '15%';
  setStatus(message);
}

function endBusy(): void {
  busy = false;
  updateConversionButtons();
  progressTrack.hidden = true;
}

function reportError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  setStatus(`Erreur : ${message}`);
  if (lastLog) console.error(lastLog);
  console.error(error);
}

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) void selectFile(file).catch(reportError);
});
importButton.addEventListener('click', openFilePicker);
dropzone.addEventListener('click', openFilePicker);
dropzone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    openFilePicker();
  }
});
dropzone.addEventListener('dragover', (event) => event.preventDefault());
dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  const file = event.dataTransfer?.files[0];
  if (file) void selectFile(file).catch(reportError);
});

for (const button of kindButtons) {
  button.addEventListener('click', () => updateKind(button.dataset.kind as MediaKind));
}
outputFormat.addEventListener('change', () => {
  updateAdvancedOptions();
  updateAudioOptions();
});
crf.addEventListener('input', () => {
  crfValue.textContent = crf.value;
});
comparisonSlider.addEventListener('input', () => updateComparisonSlider(Number(comparisonSlider.value)));
let comparisonDragging = false;
function updateFromPointer(event: PointerEvent): void {
  const bounds = comparisonStage.getBoundingClientRect();
  const position = ((event.clientX - bounds.left) / bounds.width) * 100;
  updateComparisonSlider(position);
}
comparisonStage.addEventListener('pointerdown', (event) => {
  if (comparisonControls.hidden) return;
  event.preventDefault();
  comparisonDragging = true;
  comparisonStage.setPointerCapture(event.pointerId);
  updateFromPointer(event);
});
comparisonStage.addEventListener('pointermove', (event) => {
  if (!comparisonDragging) return;
  event.preventDefault();
  updateFromPointer(event);
});
comparisonStage.addEventListener('pointerup', () => { comparisonDragging = false; });
comparisonStage.addEventListener('pointercancel', () => { comparisonDragging = false; });

convertButton.addEventListener('click', async () => {
  if (!currentFile || busy || metadataPending) return;
  const file = currentFile;
  const source = currentKind === 'image' && imageSource
    ? imageSource
    : { blob: file, name: file.name };
  beginBusy('Chargement du moteur FFmpeg WASM…');
  try {
    await ensureFfmpegLoaded();
    let inputName = source.name;
    let inputData = new Uint8Array(await source.blob.arrayBuffer());
    let request = makeRequest(file, source.name);
    if (currentKind === 'image' && Number(upscale.value) > 1) {
      setStatus('Préparation de l’image pour le modèle IA…');
      const png = await prepareImage(source.blob, source.name);
      const scale = Number(upscale.value) as 2 | 4;
      const aiResult = await ai.run('upscale', new Uint8Array(await png.arrayBuffer()), scale);
      inputName = `${source.name.replace(/\.[^.]+$/, '')}-ai.png`;
      inputData = new Uint8Array(await aiResult.blob.arrayBuffer());
      request = makeRequest(file, inputName, outputFormat.value, 1);
    }
    setStatus('Conversion en cours…');
    const blob = await convertWithFfmpeg(ffmpeg, inputData, inputName, request);
    const downloadName = outputName(source.name, request.outputFormat);
    await showResult(blob, downloadName, request.outputFormat.toUpperCase());
    if (currentKind === 'image') imageSource = { blob, name: downloadName };
    setStatus('Conversion terminée.');
  } catch (error) {
    reportError(error);
  } finally {
    endBusy();
  }
});

backgroundButton.addEventListener('click', async () => {
  if (!currentFile || busy || metadataPending || currentKind !== 'image') return;
  const file = currentFile;
  const source = imageSource ?? { blob: file, name: file.name };
  beginBusy('Préparation de l’image pour le modèle IA…');
  try {
    const png = await prepareImage(source.blob, source.name);
    const result = await ai.run('remove-background', new Uint8Array(await png.arrayBuffer()));
    const resultName = `${source.name.replace(/\.[^.]+$/, '')}-sans-fond.png`;
    await showResult(result.blob, resultName, 'PNG · fond supprimé');
    imageSource = { blob: result.blob, name: resultName };
    setStatus('Arrière-plan supprimé. La conversion utilisera cette image.');
  } catch (error) {
    reportError(error);
  } finally {
    endBusy();
  }
});

window.addEventListener('resize', drawAudioLevels);
videoPreviewPlayer.addEventListener('loadedmetadata', () => {
  if (!videoPreviewUrl) return;
  videoPreviewPlayer.currentTime = 0;
  const duration = Number.isFinite(videoPreviewPlayer.duration)
    ? ` · ${videoPreviewPlayer.duration.toFixed(1).replace('.', ',')} s`
    : '';
  videoPreviewInfo.textContent = `${videoPreviewPlayer.videoWidth}×${videoPreviewPlayer.videoHeight}${duration} · lecture locale`;
});
videoPreviewPlayer.addEventListener('loadeddata', () => {
  if (!videoPreviewUrl) return;
  videoPreviewPlayer.pause();
  videoPreviewPlayer.currentTime = 0;
});
videoPreviewPlayer.addEventListener('error', () => {
  if (videoPreviewUrl) videoPreviewInfo.textContent = 'Lecture vidéo indisponible';
});
updateKind('image');
