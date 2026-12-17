import { assets } from './assets';

type AssetEntry = {
  status: 'pending' | 'loaded' | 'failed';
  promise: Promise<string>;
  source: string;
  image?: HTMLImageElement;
};
export type AssetProgress = { loaded: number; total: number };

const entries = new Map<string, AssetEntry>();
const queue: (() => void)[] = [];
const listeners = new Set<() => void>();
const CONCURRENCY = 6;
const TIMEOUT = 120_000;
let running = 0;
let progress: AssetProgress = { loaded: 0, total: 0 };

function notify() {
  progress = { loaded: [...entries.values()].filter((entry) => entry.status === 'loaded').length, total: entries.size };
  listeners.forEach((listener) => listener());
}

export const getAssetProgress = () => progress;
export function subscribeAssetProgress(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function drain() {
  while (running < CONCURRENCY && queue.length) queue.shift()!();
}

function enqueue(src: string, media: boolean): Promise<string> {
  const cached = entries.get(src);
  if (cached && cached.status !== 'failed') return cached.promise;
  let resolve!: (source: string) => void;
  let reject!: (error: Error) => void;
  const entry: AssetEntry = { status: 'pending', source: src,
    promise: new Promise<string>((success, failure) => { resolve = success; reject = failure; }) };
  // Discovery is intentionally fire-and-forget; waitForAssets reports failures at the entry gate.
  void entry.promise.catch(() => {});
  entries.set(src, entry);
  queue.push(() => {
    running++;
    let settled = false;
    const controller = new AbortController();
    const finish = (error?: unknown, source = src) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (entry.image) entry.image.onload = entry.image.onerror = null;
      entry.status = error ? 'failed' : 'loaded';
      entry.source = source;
      running--;
      if (error) reject(new Error('Não foi possível carregar os recursos do jogo. Verifique sua conexão e tente novamente.'));
      else resolve(source);
      notify();
      drain();
    };
    const timer = setTimeout(() => { controller.abort(); finish(new Error('timeout')); }, TIMEOUT);
    if (media) {
      void fetch(src, { signal: controller.signal }).then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.blob();
      }).then((blob) => {
        if (!settled) finish(undefined, URL.createObjectURL(blob));
      }).catch(finish);
    } else {
      const image = new Image();
      entry.image = image; // Retain decoded images for reuse throughout this page.
      image.onload = () => {
        if (image.decode) void image.decode().then(() => finish()).catch(finish);
        else finish();
      };
      image.onerror = () => finish(new Error('image'));
      image.decoding = 'async';
      image.src = src;
    }
  });
  notify();
  drain();
  return entry.promise;
}

function imageSources(data: unknown, sources = new Set<string>()): Set<string> {
  if (typeof data === 'string') {
    if (/^\/media\/.*\.(png|jpe?g|webp|svg|gif|avif)$/i.test(data)) sources.add(data);
  } else if (Array.isArray(data)) data.forEach((value) => imageSources(value, sources));
  else if (data && typeof data === 'object') Object.values(data).forEach((value) => imageSources(value, sources));
  return sources;
}

/** Discover image URLs as each JSON arrives, rather than waiting for all endpoints. */
export function preloadDataAssets(data: unknown): void {
  if (typeof Image !== 'undefined') imageSources(data).forEach((src) => { void enqueue(src, false); });
}

/** One complete download shared by the gate and every media consumer. */
export function preloadMediaAsset(src: string): Promise<string> { return enqueue(src, true); }
export function getAssetSource(src: string): string { return entries.get(src)?.source ?? src; }

export async function waitForAssets(data?: unknown): Promise<void> {
  if (data !== undefined) {
    // Account barriers only include resources from that account's current responses.
    await Promise.all([...imageSources(data)].map((src) => entries.get(src)?.promise ?? enqueue(src, false)));
    return;
  }
  // Requests can discover more images while earlier images are still decoding.
  let batch: AssetEntry[];
  do {
    batch = [...entries.values()];
    await Promise.all(batch.map((entry) => entry.promise));
  } while (batch.length !== entries.size || [...entries.values()].some((entry) => entry.status === 'pending'));
}

export async function preloadGameAssets(): Promise<void> {
  preloadDataAssets(assets);
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const media = Object.values(assets).filter((src) => /\.(mp3|ogg|wav|mp4)$/i.test(src) && !(reducedMotion && src.endsWith('.mp4')));
  await Promise.all([waitForAssets(assets), ...media.map(preloadMediaAsset)]);
}
