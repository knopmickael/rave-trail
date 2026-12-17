// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('começa pelos assets recebidos, limita a concorrência e não repete imagens já carregadas', async () => {
  vi.resetModules();
  const started: FakeImage[] = [];
  class FakeImage {
    naturalWidth = 100;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_src: string) { started.push(this); }
  }
  vi.stubGlobal('Image', FakeImage);
  const { preloadDataAssets } = await import('./asset-preloader');
  const urls = Array.from({ length: 12 }, (_, index) => `/media/portraits/${index}.webp`);
  preloadDataAssets({ units: urls.map((portrait) => ({ portrait, illustration: portrait })) });
  expect(started).toHaveLength(6);
  started[0].onload!();
  expect(started).toHaveLength(7);
  for (let index = 1; index < 12; index++) started[index].onload!();
  preloadDataAssets(urls);
  expect(started).toHaveLength(12);
});

it('uma imagem indisponível não bloqueia a fila e pode ser tentada novamente', async () => {
  vi.resetModules();
  const started: FakeImage[] = [];
  class FakeImage {
    naturalWidth = 0;
    onerror: (() => void) | null = null;
    set src(_src: string) { started.push(this); }
  }
  vi.stubGlobal('Image', FakeImage);
  const { preloadDataAssets } = await import('./asset-preloader');
  preloadDataAssets('/media/missing.png');
  started[0].onerror!();
  preloadDataAssets('/media/missing.png');
  expect(started).toHaveLength(2);
  started[1].onerror!();
});

it('encerra download travado com timeout e libera a fila para nova tentativa', async () => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})));
  const loader = await import('./asset-preloader');
  const loading = loader.preloadMediaAsset('/media/video/stalled.mp4');
  const failed = expect(loading).rejects.toThrow('Não foi possível carregar');
  await vi.advanceTimersByTimeAsync(120_000);
  await failed;
  expect(vi.mocked(fetch).mock.calls[0][1]!.signal!.aborted).toBe(true);
});

it('só conclui a imagem depois de decodificar e informa progresso real', async () => {
  vi.resetModules();
  let image!: FakeImage;
  let decoded!: () => void;
  class FakeImage {
    naturalWidth = 100;
    onload: (() => void) | null = null;
    decode = () => new Promise<void>((resolve) => { decoded = resolve; });
    set src(_src: string) { image = this; }
  }
  vi.stubGlobal('Image', FakeImage);
  const loader = await import('./asset-preloader');
  loader.preloadDataAssets('/media/portrait.webp');
  let ready = false;
  const waiting = loader.waitForAssets().then(() => { ready = true; });
  image.onload!();
  await Promise.resolve();
  expect(ready).toBe(false);
  expect(loader.getAssetProgress()).toEqual({ loaded: 0, total: 1 });
  decoded();
  await waiting;
  expect(loader.getAssetProgress()).toEqual({ loaded: 1, total: 1 });
});

it('compartilha o download de mídia e só disponibiliza o Blob depois do corpo completo', async () => {
  vi.resetModules();
  let finish!: (value: Blob) => void;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, blob: () => new Promise<Blob>((resolve) => { finish = resolve; }) }));
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => 'blob:ready'); });
  const loader = await import('./asset-preloader');
  const first = loader.preloadMediaAsset('/media/video/sky.mp4');
  const second = loader.preloadMediaAsset('/media/video/sky.mp4');
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  expect(loader.getAssetSource('/media/video/sky.mp4')).toBe('/media/video/sky.mp4');
  expect(loader.getAssetProgress()).toEqual({ loaded: 0, total: 1 });
  finish(new Blob(['video']));
  expect(await first).toBe('blob:ready');
  expect(await second).toBe('blob:ready');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(loader.getAssetSource('/media/video/sky.mp4')).toBe('blob:ready');
});

it('informa falha e permite retry sem baixar novamente recursos bem-sucedidos', async () => {
  vi.resetModules();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValue({ ok: true, blob: async () => new Blob(['audio']) }));
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => 'blob:audio'); });
  const loader = await import('./asset-preloader');
  await expect(loader.preloadMediaAsset('/media/audio/base.mp3')).rejects.toThrow();
  await expect(loader.waitForAssets()).rejects.toThrow();
  await loader.preloadMediaAsset('/media/audio/base.mp3');
  await loader.preloadMediaAsset('/media/audio/base.mp3');
  await loader.waitForAssets();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(loader.getAssetProgress()).toEqual({ loaded: 1, total: 1 });
});
