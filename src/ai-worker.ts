/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm';
import {
  applyMask,
  normalizeMask,
  nchwToRgba,
  resizeMaskBilinear,
  rgbaToAlpha,
  rgbaToNchw,
} from './ai-utils';

export type AiAction = 'upscale' | 'remove-background';

export interface AiRequest {
  id: number;
  action: AiAction;
  data: Uint8Array;
  scale?: 2 | 4;
  assetBase: string;
  modelBase: string;
}

interface DecodedImage {
  bitmap: ImageBitmap;
  rgba: ImageData;
  rgb: ImageData;
  width: number;
  height: number;
}

interface AiOutput {
  data: Uint8Array;
  width: number;
  height: number;
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
let runtimePromise: Promise<void> | null = null;
let runtimeAssetBase = '';
let upscaleSession: ort.InferenceSession | null = null;
let backgroundSession: ort.InferenceSession | null = null;

async function fetchAsset(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Impossible de charger ${url} (${response.status})`);
  return response.blob();
}

async function initializeRuntime(assetBase: string): Promise<void> {
  if (runtimePromise) return runtimePromise;
  runtimeAssetBase = assetBase;
  runtimePromise = (async () => {
    scope.postMessage({ type: 'status', message: 'Chargement du runtime IA WASM…' });
    const [mjs, wasm] = await Promise.all([
      fetchAsset(new URL('ort/ort-wasm-simd-threaded.mjs', assetBase).href),
      fetchAsset(new URL('ort/ort-wasm-simd-threaded.wasm', assetBase).href),
    ]);
    const mjsURL = URL.createObjectURL(mjs);
    const wasmURL = URL.createObjectURL(wasm);
    ort.env.wasm.wasmPaths = { mjs: mjsURL, wasm: wasmURL };
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
  })().catch((error) => {
    runtimePromise = null;
    throw error;
  });
  return runtimePromise;
}

async function getUpscaleSession(assetBase: string, modelBase: string): Promise<ort.InferenceSession> {
  await initializeRuntime(assetBase);
  if (!upscaleSession) {
    scope.postMessage({ type: 'status', message: 'Chargement du modèle Real-ESRGAN…' });
    upscaleSession = await ort.InferenceSession.create(
      new URL('realesrgan.onnx', modelBase).href,
      { executionProviders: ['wasm'] },
    );
  }
  return upscaleSession;
}

async function getBackgroundSession(assetBase: string, modelBase: string): Promise<ort.InferenceSession> {
  await initializeRuntime(assetBase);
  if (!backgroundSession) {
    scope.postMessage({ type: 'status', message: 'Chargement du modèle U²-Net-p…' });
    backgroundSession = await ort.InferenceSession.create(
      new URL('u2netp.onnx', modelBase).href,
      { executionProviders: ['wasm'] },
    );
  }
  return backgroundSession;
}

async function decodeImage(data: Uint8Array): Promise<DecodedImage> {
  const bitmap = await createImageBitmap(new Blob([data.buffer as ArrayBuffer], { type: 'image/png' }));
  const width = bitmap.width;
  const height = bitmap.height;
  const rgbaCanvas = new OffscreenCanvas(width, height);
  const rgbaContext = rgbaCanvas.getContext('2d', { willReadFrequently: true });
  if (!rgbaContext) throw new Error('Canvas 2D indisponible');
  rgbaContext.drawImage(bitmap, 0, 0);
  const rgba = rgbaContext.getImageData(0, 0, width, height);
  const rgbCanvas = new OffscreenCanvas(width, height);
  const rgbContext = rgbCanvas.getContext('2d', { willReadFrequently: true });
  if (!rgbContext) throw new Error('Canvas 2D indisponible');
  rgbContext.fillStyle = '#ffffff';
  rgbContext.fillRect(0, 0, width, height);
  rgbContext.drawImage(bitmap, 0, 0);
  const rgb = rgbContext.getImageData(0, 0, width, height);
  return { bitmap, rgba, rgb, width, height };
}

async function encodePng(canvas: OffscreenCanvas): Promise<Uint8Array> {
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer());
}

function imageDataFrom(data: Uint8ClampedArray, width: number, height: number): ImageData {
  const imageData = new ImageData(width, height);
  imageData.data.set(data);
  return imageData;
}

async function upscaleImage(request: AiRequest): Promise<AiOutput> {
  const decoded = await decodeImage(request.data);
  try {
    const session = await getUpscaleSession(request.assetBase, request.modelBase);
    scope.postMessage({ type: 'status', message: 'Agrandissement avec Real-ESRGAN…' });
    const inputName = session.inputNames[0];
    const outputName = session.outputNames[0];
    const input = new ort.Tensor(
      'float32',
      rgbaToNchw(decoded.rgb.data, decoded.width, decoded.height),
      [1, 3, decoded.height, decoded.width],
    );
    const results = await session.run({ [inputName]: input });
    const output = results[outputName];
    const outputWidth = decoded.width * 4;
    const outputHeight = decoded.height * 4;
    if (output.dims[2] !== outputHeight || output.dims[3] !== outputWidth) {
      throw new Error('Dimensions inattendues du modèle de upscaling');
    }
    const alphaCanvas = new OffscreenCanvas(outputWidth, outputHeight);
    const alphaContext = alphaCanvas.getContext('2d', { willReadFrequently: true });
    if (!alphaContext) throw new Error('Canvas 2D indisponible');
    alphaContext.drawImage(decoded.bitmap, 0, 0, outputWidth, outputHeight);
    const alpha = alphaContext.getImageData(0, 0, outputWidth, outputHeight);
    const rgba = nchwToRgba(output.data as Float32Array, outputWidth, outputHeight, rgbaToAlpha(alpha.data));
    const outputCanvas = new OffscreenCanvas(outputWidth, outputHeight);
    const outputContext = outputCanvas.getContext('2d');
    if (!outputContext) throw new Error('Canvas 2D indisponible');
    outputContext.putImageData(imageDataFrom(rgba, outputWidth, outputHeight), 0, 0);
    let finalCanvas = outputCanvas;
    if (request.scale === 2) {
      const scaledCanvas = new OffscreenCanvas(decoded.width * 2, decoded.height * 2);
      const scaledContext = scaledCanvas.getContext('2d');
      if (!scaledContext) throw new Error('Canvas 2D indisponible');
      scaledContext.imageSmoothingEnabled = true;
      scaledContext.drawImage(outputCanvas, 0, 0, decoded.width * 2, decoded.height * 2);
      finalCanvas = scaledCanvas;
    }
    return { data: await encodePng(finalCanvas), width: finalCanvas.width, height: finalCanvas.height };
  } finally {
    decoded.bitmap.close();
  }
}

async function removeBackground(request: AiRequest): Promise<AiOutput> {
  const decoded = await decodeImage(request.data);
  try {
    const session = await getBackgroundSession(request.assetBase, request.modelBase);
    scope.postMessage({ type: 'status', message: 'Suppression de l’arrière-plan avec U²-Net-p…' });
    const smallCanvas = new OffscreenCanvas(320, 320);
    const smallContext = smallCanvas.getContext('2d', { willReadFrequently: true });
    if (!smallContext) throw new Error('Canvas 2D indisponible');
    smallContext.drawImage(decoded.bitmap, 0, 0, 320, 320);
    const small = smallContext.getImageData(0, 0, 320, 320);
    const normalized = rgbaToNchw(small.data, 320, 320);
    const mean = [0.485, 0.456, 0.406];
    const std = [0.229, 0.224, 0.225];
    const plane = 320 * 320;
    for (let channel = 0; channel < 3; channel += 1) {
      for (let index = 0; index < plane; index += 1) {
        const offset = channel * plane + index;
        normalized[offset] = (normalized[offset] - mean[channel]) / std[channel];
      }
    }
    const input = new ort.Tensor('float32', normalized, [1, 3, 320, 320]);
    const results = await session.run({ [session.inputNames[0]]: input });
    const output = results[session.outputNames[0]];
    const mask = normalizeMask(output.data as Float32Array);
    const resizedMask = resizeMaskBilinear(mask, 320, 320, decoded.width, decoded.height);
    const cutout = applyMask(decoded.rgba.data, resizedMask);
    const outputCanvas = new OffscreenCanvas(decoded.width, decoded.height);
    const outputContext = outputCanvas.getContext('2d');
    if (!outputContext) throw new Error('Canvas 2D indisponible');
    outputContext.putImageData(imageDataFrom(cutout, decoded.width, decoded.height), 0, 0);
    return { data: await encodePng(outputCanvas), width: decoded.width, height: decoded.height };
  } finally {
    decoded.bitmap.close();
  }
}

scope.onmessage = async (event: MessageEvent<AiRequest>) => {
  const request = event.data;
  try {
    const output = request.action === 'upscale'
      ? await upscaleImage(request)
      : await removeBackground(request);
    scope.postMessage({
      type: 'result',
      id: request.id,
      action: request.action,
      data: output.data,
      width: output.width,
      height: output.height,
    }, [output.data.buffer as ArrayBuffer]);
  } catch (error) {
    scope.postMessage({
      type: 'error',
      id: request.id,
      action: request.action,
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
