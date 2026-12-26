import type { AiAction, AiRequest } from './ai-worker';

export interface AiResult {
  blob: Blob;
  width: number;
  height: number;
}

interface PendingRequest {
  resolve: (result: AiResult) => void;
  reject: (error: Error) => void;
}

export class AiClient {
  private readonly worker: Worker;
  private readonly pending = new Map<number, PendingRequest>();
  private nextId = 1;

  constructor(onStatus: (message: string) => void) {
    this.worker = new Worker(new URL('./ai-worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (event: MessageEvent) => {
      const message = event.data;
      if (message.type === 'status') {
        onStatus(message.message);
        return;
      }
      const request = this.pending.get(message.id);
      if (!request) return;
      this.pending.delete(message.id);
      if (message.type === 'error') {
        request.reject(new Error(message.message));
        return;
      }
      if (message.type === 'result') {
        request.resolve({
          blob: new Blob([message.data.buffer as ArrayBuffer], { type: 'image/png' }),
          width: message.width,
          height: message.height,
        });
      }
    };
    this.worker.onerror = (event) => {
      for (const request of this.pending.values()) request.reject(new Error(event.message));
      this.pending.clear();
    };
  }

  run(action: AiAction, data: Uint8Array, scale?: 2 | 4): Promise<AiResult> {
    const id = this.nextId++;
    const request: AiRequest = {
      id,
      action,
      data,
      scale,
      assetBase: new URL('ai/', document.baseURI).href,
      modelBase: new URL('models/', document.baseURI).href,
    };
    return new Promise<AiResult>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage(request, [data.buffer as ArrayBuffer]);
    });
  }
}
