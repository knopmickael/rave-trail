// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let attempts: Map<string, number>;
let failing: Set<string>;

beforeEach(() => {
  vi.resetModules();
  attempts = new Map();
  failing = new Set();
  class FakeImage {
    naturalWidth = 100;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    decode = async () => {};
    set src(src: string) {
      attempts.set(src, (attempts.get(src) ?? 0) + 1);
      queueMicrotask(() => failing.has(src) ? this.onerror?.() : this.onload?.());
    }
  }
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('URL', class extends URL { static createObjectURL = () => 'blob:media'; });
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.startsWith('/media/')) return new Response('media');
    const body = path === '/api/campaigns' ? { campaigns: [
      { id: 'open', available: true, image: '/media/open.webp' },
      { id: 'locked', available: false, image: '/media/locked.webp' },
    ] } : path.endsWith('/map') ? { map: { image: '/media/map.webp' } }
      : path === '/api/catalog' ? { catalog: { portrait: '/media/account.webp' } }
        : path === '/api/progress' ? { progress: {} }
          : path === '/api/character-unlocks' ? { unlocks: {} } : { quickBattle: {} };
    return Response.json(body);
  }));
});
afterEach(() => vi.unstubAllGlobals());

it('repete imagens das campanhas em cache e conclui com uma única nova tentativa', async () => {
  const loader = await import('./asset-preloader');
  const { preloadGameData } = await import('./api');
  failing.add('/media/locked.webp');
  await preloadGameData();
  await expect(loader.waitForAssets()).rejects.toThrow();
  const firstAttempts = attempts.get('/media/locked.webp')!;
  failing.clear();
  await preloadGameData();
  await expect(loader.waitForAssets()).resolves.toBeUndefined();
  expect(attempts.get('/media/locked.webp')).toBe(firstAttempts + 1);
  expect(attempts.get('/media/open.webp')).toBe(1);
});

it('o retry estático não herda falhas das imagens da conta', async () => {
  const loader = await import('./asset-preloader');
  failing.add('/media/account.webp');
  loader.preloadDataAssets('/media/account.webp');
  await expect(loader.waitForAssets()).rejects.toThrow();
  await expect(loader.preloadGameAssets()).resolves.toBeUndefined();
});

it('a barreira da conta atual ignora falhas de recursos de uma conta anterior', async () => {
  const loader = await import('./asset-preloader');
  failing.add('/media/previous.webp');
  loader.preloadDataAssets('/media/previous.webp');
  await expect(loader.waitForAssets()).rejects.toThrow();
  const current = { portrait: '/media/current.webp' };
  loader.preloadDataAssets(current);
  await expect(loader.waitForAssets(current)).resolves.toBeUndefined();
});

it('não descobre imagens em respostas recebidas depois de encerrar a sessão', async () => {
  const loader = await import('./asset-preloader');
  const { api, clearGameData } = await import('./api');
  let finish!: (response: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const previous = api.catalog();
  clearGameData();
  finish(Response.json({ catalog: { portrait: '/media/stale.webp' } }));
  await previous;
  expect(loader.getAssetProgress().total).toBe(0);
});
