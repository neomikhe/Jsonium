import { afterEach, describe, expect, it, vi } from 'vitest';
import { spawnWorker } from './spawn-worker';

class FakeWorker {
  static readonly created: { url: string; options: WorkerOptions | undefined }[] = [];

  constructor(url: string, options?: WorkerOptions) {
    FakeWorker.created.push({ url, options });
  }
}

function stubBrowser(): Blob[] {
  const blobs: Blob[] = [];
  vi.stubGlobal('self', { location: { origin: 'https://jsonium.example' } });
  vi.stubGlobal('Worker', FakeWorker);
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    blobs.push(blob as Blob);
    return 'blob:https://jsonium.example/arranque';
  });
  return blobs;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  FakeWorker.created.length = 0;
});

describe('spawnWorker', () => {
  it('arranca desde un blob para que el worker herede la CSP', () => {
    stubBrowser();
    spawnWorker('/assets/parse.worker.js');

    expect(FakeWorker.created).toEqual([
      { url: 'blob:https://jsonium.example/arranque', options: { type: 'module' } },
    ]);
  });

  it('importa el modulo real con una URL absoluta y escapada', async () => {
    const blobs = stubBrowser();
    spawnWorker('/assets/raro".js');

    const source = await blobs[0]?.text();
    expect(source).toBe('import "https://jsonium.example/assets/raro%22.js";');
  });
});
