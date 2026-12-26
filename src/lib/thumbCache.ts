import type { BridgeFetchFn } from './youtubeKa';

const dataUrlCache = new Map<string, string>();
const inflightCache = new Map<string, Promise<string>>();

const MAX_CONCURRENCY = 2;
let activeCount = 0;
let thumbnailsPaused = false;
const queue: Array<() => void> = [];

function runNext(): void {
  if (thumbnailsPaused) return;
  while (activeCount < MAX_CONCURRENCY && queue.length > 0) {
    const fn = queue.shift();
    if (fn) fn();
  }
}

export function setThumbnailsPaused(paused: boolean): void {
  thumbnailsPaused = paused;
  if (!paused) {
    // Give the browser a brief tick to finish rendering/starting video before resuming thumbnails
    window.setTimeout(runNext, 120);
  }
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeCount++;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeCount--;
          runNext();
        });
    };
    if (!thumbnailsPaused && activeCount < MAX_CONCURRENCY) start();
    else queue.push(start);
  });
}

function normalizeProxyTarget(rawUrl: string): string {
  const s = rawUrl.trim();
  if (!s) return '';
  if (s.startsWith('/api/proxy/image?u=')) {
    try {
      const u = new URL(s, window.location.origin);
      return u.searchParams.get('u') || '';
    } catch {
      return '';
    }
  }
  return s;
}

export function getCachedBase64Thumb(url?: string): string {
  if (!url) return '';
  if (url.startsWith('data:image/')) return url;
  return dataUrlCache.get(url) || '';
}

export function fetchBase64Thumbnail(
  rawUrl: string,
  bridgeFetch?: BridgeFetchFn,
  fallbackVideoId?: string
): Promise<string> {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    if (fallbackVideoId) {
      return fetchBase64Thumbnail(
        `https://i.ytimg.com/vi/${encodeURIComponent(fallbackVideoId)}/hqdefault.jpg`,
        bridgeFetch
      );
    }
    return Promise.resolve('');
  }
  if (trimmed.startsWith('data:image/')) {
    return Promise.resolve(trimmed);
  }
  const hit = dataUrlCache.get(trimmed);
  if (hit) return Promise.resolve(hit);

  const existing = inflightCache.get(trimmed);
  if (existing) return existing;

  const targetUrl = normalizeProxyTarget(trimmed);
  if (!targetUrl) return Promise.resolve('');

  const promise = enqueue(async () => {
    // 1. Try direct Origin:null sandboxed iframe bridge first for YouTube thumbnails (matches original ka repo)
    const isYtImg = targetUrl.includes('ytimg.com') || targetUrl.includes('ggpht.com') || targetUrl.includes('googleusercontent.com');
    if (bridgeFetch && isYtImg) {
      try {
        const res = await bridgeFetch(targetUrl, 'GET', null, 10000, true);
        if (res?.dataUrl && res.dataUrl.startsWith('data:image/')) {
          dataUrlCache.set(trimmed, res.dataUrl);
          return res.dataUrl;
        }
      } catch {
        // fall through to server base64 proxy
      }
    }

    // 2. Fetch via server SSRF-safe base64 proxy (/api/proxy/image-base64)
    try {
      const r = await fetch(`/api/proxy/image-base64?u=${encodeURIComponent(targetUrl)}`);
      if (r.ok) {
        const data = await r.json();
        const dataUrl = String(data?.dataUrl || '');
        if (dataUrl.startsWith('data:image/')) {
          dataUrlCache.set(trimmed, dataUrl);
          return dataUrl;
        }
      }
    } catch {
      // fall through
    }

    // 3. If YouTube thumbnail failed on high-res URL, try hqdefault.jpg fallback as base64
    if (fallbackVideoId && !targetUrl.includes('/hqdefault.jpg')) {
      const fallbackUrl = `https://i.ytimg.com/vi/${encodeURIComponent(fallbackVideoId)}/hqdefault.jpg`;
      if (bridgeFetch) {
        try {
          const res = await bridgeFetch(fallbackUrl, 'GET', null, 10000, true);
          if (res?.dataUrl && res.dataUrl.startsWith('data:image/')) {
            dataUrlCache.set(trimmed, res.dataUrl);
            return res.dataUrl;
          }
        } catch {
          // try proxy fallback
        }
      }
      try {
        const r = await fetch(`/api/proxy/image-base64?u=${encodeURIComponent(fallbackUrl)}`);
        if (r.ok) {
          const data = await r.json();
          const dataUrl = String(data?.dataUrl || '');
          if (dataUrl.startsWith('data:image/')) {
            dataUrlCache.set(trimmed, dataUrl);
            return dataUrl;
          }
        }
      } catch {
        // give up cleanly
      }
    }

    return '';
  }).finally(() => {
    inflightCache.delete(trimmed);
  });

  inflightCache.set(trimmed, promise);
  return promise;
}
