import express from 'express';
import http from 'node:http';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import dns from 'node:dns/promises';
import net from 'node:net';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { createApiApp } from './api-app.ts';
import { createApp as mountGmusicApp } from './gmusic-server.ts';
import { registerAbemaRoutes } from './abema-server.ts';
import { registerDownloaderRoutes } from './downloader-server.ts';
import { registerScramjetRoutes } from './src/gmusic/server/tools/scramjetRoutes.ts';
import { registerBiliRoutes } from './bili-server.ts';
import { registerLineRoutes } from './line-server.ts';
import { registerOsRoutes } from './os-server.ts';

dotenv.config();

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Resolve yt-dlp executable cleanly (PATH, env, or workspace .bin/yt-dlp)
function resolveYtDlpPath(): string | null {
  const candidates = [
    process.env.YTDLP_BIN || '',
    path.resolve(process.cwd(), '.bin', 'yt-dlp'),
    '/usr/local/bin/yt-dlp',
    '/usr/bin/yt-dlp',
  ].filter(Boolean);

  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) {
        try {
          fs.accessSync(c, fs.constants.X_OK);
        } catch {
          fs.chmodSync(c, 0o755);
          fs.accessSync(c, fs.constants.X_OK);
        }
        return c;
      }
    } catch {
      // continue checking
    }
  }
  return null;
}

let cachedYtDlpPath: string | null = resolveYtDlpPath();
let cachedYtDlpVersion: string | null = null;

async function getYtDlpStatus(): Promise<{ available: boolean; version: string | null; path: string | null }> {
  if (!cachedYtDlpPath) {
    cachedYtDlpPath = resolveYtDlpPath();
  }
  if (!cachedYtDlpPath) {
    // Fallback to checking PATH binary name
    try {
      const { stdout } = await execFileAsync('yt-dlp', ['--version'], {
        timeout: 5000,
        windowsHide: true,
      });
      cachedYtDlpPath = 'yt-dlp';
      cachedYtDlpVersion = stdout.trim();
      return { available: true, version: cachedYtDlpVersion, path: cachedYtDlpPath };
    } catch {
      return { available: false, version: null, path: null };
    }
  }
  if (cachedYtDlpVersion) {
    return { available: true, version: cachedYtDlpVersion, path: cachedYtDlpPath };
  }
  try {
    const { stdout } = await execFileAsync(cachedYtDlpPath, ['--version'], {
      timeout: 5000,
      windowsHide: true,
    });
    cachedYtDlpVersion = stdout.trim();
    return { available: true, version: cachedYtDlpVersion, path: cachedYtDlpPath };
  } catch {
    return { available: false, version: null, path: null };
  }
}

// ---------------------------------------------------------------------------
// Security: URL validation, hostname allowlists, and private-IP SSRF guards
// ---------------------------------------------------------------------------

type Platform = 'youtube' | 'instagram';

const PLATFORM_HOSTS: Record<Platform, string[]> = {
  youtube: ['youtube.com', 'youtu.be', 'music.youtube.com'],
  instagram: ['instagram.com', 'instagr.am'],
};

const MEDIA_CDN_SUFFIXES = [
  'googlevideo.com',
  'youtube.com',
  'ytimg.com',
  'ggpht.com',
  'googleusercontent.com',
  'akamaized.net',
  'instagram.com',
  'cdninstagram.com',
  'fbcdn.net',
];

const IMAGE_CDN_SUFFIXES = [
  'ytimg.com',
  'ggpht.com',
  'googleusercontent.com',
  'cdninstagram.com',
  'fbcdn.net',
  'yimg.jp',
];

function hostMatchesSuffix(hostname: string, suffixes: string[]): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, '');
  return suffixes.some((s) => h === s || h.endsWith(`.${s}`));
}

function detectPlatformFromUrl(raw: string): Platform | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const host = u.hostname.toLowerCase().replace(/\.$/, '');
    if (hostMatchesSuffix(host, PLATFORM_HOSTS.youtube)) return 'youtube';
    if (hostMatchesSuffix(host, PLATFORM_HOSTS.instagram)) return 'instagram';
    return null;
  } catch {
    return null;
  }
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.toLowerCase();
  if (clean.includes(':')) {
    // IPv6 loopback / unique local / link-local / IPv4-mapped
    if (
      clean === '::1' ||
      clean === '::' ||
      clean.startsWith('fc') ||
      clean.startsWith('fd') ||
      clean.startsWith('fe80:') ||
      clean.startsWith('::ffff:127.') ||
      clean.startsWith('::ffff:10.') ||
      clean.startsWith('::ffff:192.168.') ||
      clean.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    const v4Mapped = clean.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4Mapped) return isPrivateOrReservedIp(v4Mapped[1]);
    return false;
  }

  const parts = clean.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

async function assertSafeUpstreamUrl(
  rawUrl: string,
  allowedSuffixes: string[],
  allowAnyPublic = false
): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Unsupported URL scheme');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials in URL are not allowed');
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost') {
    throw new Error('Host not allowed');
  }
  if (!allowAnyPublic && !hostMatchesSuffix(host, allowedSuffixes)) {
    throw new Error(`Host not in allowlist: ${host}`);
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) throw new Error('Private IP blocked');
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length) throw new Error('DNS resolution failed');
  for (const r of records) {
    if (isPrivateOrReservedIp(r.address)) {
      throw new Error('Resolved private IP blocked');
    }
  }
  return parsed;
}

// ---------------------------------------------------------------------------
// Opaque In-Memory Proxy Token Store (prevents arbitrary SSRF & header injection)
// ---------------------------------------------------------------------------

interface ProxyEntry {
  url: string;
  headers: Record<string, string>;
  kind: 'hls' | 'media';
  expiresAt: number;
}

const TOKEN_TTL_MS = 25 * 60 * 1000;
const MAX_TOKENS = 4000;
const proxyTokens = new Map<string, ProxyEntry>();

function pruneTokens(): void {
  const now = Date.now();
  if (proxyTokens.size > MAX_TOKENS) {
    const excess = proxyTokens.size - MAX_TOKENS + 200;
    let removed = 0;
    for (const [k, v] of proxyTokens) {
      if (removed >= excess || v.expiresAt < now) {
        proxyTokens.delete(k);
        removed++;
      }
    }
    return;
  }
  for (const [k, v] of proxyTokens) {
    if (v.expiresAt < now) proxyTokens.delete(k);
  }
}

function sanitizeUpstreamHeaders(raw: unknown, rawCookies?: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (raw && typeof raw === 'object') {
    const allowedKeys = new Set([
      'user-agent',
      'referer',
      'origin',
      'accept-language',
      'accept',
      'sec-fetch-mode',
    ]);
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const lk = k.toLowerCase();
      if (!allowedKeys.has(lk)) continue;
      if (typeof v === 'string' && v.length < 512 && !/[\r\n]/.test(v)) {
        out[k] = v;
      }
    }
  }
  // Attach Cookie header strictly from yt-dlp's own extracted metadata (never from client input)
  if (typeof rawCookies === 'string' && rawCookies.trim() && rawCookies.length < 4096) {
    const cleaned = rawCookies
      .split(';')
      .map((part) => part.trim())
      .filter((part) => part && part.includes('=') && !/[\r\n]/.test(part))
      .map((part) => {
        // Strip cookie attributes if yt-dlp returned Set-Cookie style pairs
        const eqIdx = part.indexOf('=');
        const rawName = part.slice(0, eqIdx).trim();
        const name = rawName.toLowerCase();
        if (['path', 'domain', 'expires', 'max-age', 'samesite', 'secure', 'httponly'].includes(name)) {
          return '';
        }
        // Unquote cookie values (yt-dlp emits tt_chain_token="..."; Akamai returns 403 if quoted)
        let val = part.slice(eqIdx + 1).trim();
        if (val.length >= 2 && val.startsWith('"') && val.endsWith('"')) {
          val = val.slice(1, -1);
        }
        return `${rawName}=${val}`;
      })
      .filter(Boolean)
      .join('; ');
    if (cleaned) {
      out.Cookie = cleaned;
    }
  }
  return out;
}

function registerProxyToken(
  url: string,
  headers: Record<string, string>,
  kind: 'hls' | 'media'
): string {
  pruneTokens();
  const id = crypto.randomBytes(16).toString('base64url');
  proxyTokens.set(id, {
    url,
    headers,
    kind,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  });
  return id;
}

function getProxyToken(id: string): ProxyEntry | null {
  if (!id || id.length > 64 || !/^[A-Za-z0-9_-]+$/.test(id)) return null;
  const entry = proxyTokens.get(id);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    proxyTokens.delete(id);
    return null;
  }
  return entry;
}

async function fetchWithValidatedRedirects(
  initialUrl: string,
  headers: Record<string, string>,
  allowedSuffixes: string[],
  timeoutMs = 15000,
  allowAnyPublic = false
): Promise<{ response: globalThis.Response; finalUrl: string }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 4; hop++) {
    const safeUrl = await assertSafeUpstreamUrl(currentUrl, allowedSuffixes, allowAnyPublic);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(safeUrl.href, {
        method: 'GET',
        headers,
        redirect: 'manual',
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) return { response, finalUrl: safeUrl.href };
        currentUrl = new URL(location, safeUrl.href).href;
        continue;
      }
      return { response, finalUrl: safeUrl.href };
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }
  throw new Error('Too many redirects');
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

function formatDuration(sec: unknown): string {
  const n = Number(sec);
  if (!Number.isFinite(n) || n <= 0) return '';
  const total = Math.floor(n);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatCompactCount(val: unknown): string {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}億回再生`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}万回再生`;
  return `${n.toLocaleString('ja-JP')}回再生`;
}

function formatUploadDate(raw: unknown): string {
  const s = String(raw || '');
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}/${s.slice(4, 6)}/${s.slice(6, 8)}`;
  }
  return '';
}

function makeProxiedImageUrl(rawUrl: unknown): string {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    if (hostMatchesSuffix(u.hostname, IMAGE_CDN_SUFFIXES)) {
      return `/api/proxy/image?u=${encodeURIComponent(u.href)}`;
    }
    return '';
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// yt-dlp runner (strict execFile arg array, shell: false)
// ---------------------------------------------------------------------------

async function runYtDlp(args: string[], timeoutMs = 28000): Promise<string> {
  const status = await getYtDlpStatus();
  if (!status.available || !status.path) {
    throw new Error('サーバー上で yt-dlp が利用できません。');
  }
  const finalArgs = ['--no-warnings', '--no-check-certificates', '--socket-timeout', '12'];
  const cookiesPath = process.env.YTDLP_COOKIES_PATH?.trim();
  if (cookiesPath && fs.existsSync(cookiesPath)) {
    finalArgs.push('--cookies', cookiesPath);
  }
  finalArgs.push(...args);

  const { stdout } = await execFileAsync(status.path, finalArgs, {
    timeout: timeoutMs,
    maxBuffer: 25 * 1024 * 1024,
    windowsHide: true,
  });
  return stdout;
}

function mapYtDlpEntryToMediaItem(entry: any, fallbackPlatform: Platform): any | null {
  if (!entry || typeof entry !== 'object') return null;
  const rawUrl = String(entry.webpage_url || entry.original_url || entry.url || '').trim();
  if (!rawUrl) return null;

  const platform: Platform = detectPlatformFromUrl(rawUrl) || fallbackPlatform;
  const id = String(entry.id || crypto.createHash('sha1').update(rawUrl).digest('hex').slice(0, 12));

  let canonicalUrl = rawUrl;
  if (platform === 'youtube' && !rawUrl.startsWith('http') && /^[A-Za-z0-9_-]{11}$/.test(id)) {
    canonicalUrl = `https://www.youtube.com/watch?v=${id}`;
  }

  let thumb = String(entry.thumbnail || '');
  if (!thumb && Array.isArray(entry.thumbnails) && entry.thumbnails.length > 0) {
    const last = entry.thumbnails[entry.thumbnails.length - 1];
    thumb = String(last?.url || '');
  }
  if (!thumb && platform === 'youtube' && /^[A-Za-z0-9_-]{11}$/.test(id)) {
    thumb = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  }

  const proxiedThumb =
    platform === 'youtube' && thumb.includes('i.ytimg.com')
      ? thumb
      : makeProxiedImageUrl(thumb) || thumb;

  return {
    id: `${platform}:${id}`,
    platform,
    videoId: platform === 'youtube' ? id : undefined,
    url: canonicalUrl,
    title: String(entry.title || entry.description?.slice(0, 60) || `${platform} 動画`),
    channelName: String(entry.uploader || entry.channel || entry.uploader_id || platform),
    channelId: entry.channel_id ? String(entry.channel_id) : undefined,
    views: formatCompactCount(entry.view_count),
    published: formatUploadDate(entry.upload_date),
    duration: formatDuration(entry.duration),
    durationSec: Number.isFinite(Number(entry.duration)) ? Number(entry.duration) : undefined,
    isLive: Boolean(entry.is_live),
    thumbnail: proxiedThumb,
    source: 'yt-dlp',
  };
}

function buildExtractedStream(info: any, sourceUrl: string, fallbackPlatform: Platform) {
  const platform: Platform = detectPlatformFromUrl(String(info.webpage_url || sourceUrl)) || fallbackPlatform;
  const globalHeaders = sanitizeUpstreamHeaders(info.http_headers, info.cookies);

  const rawFormats: any[] = Array.isArray(info.formats) ? info.formats : [];
  const hlsFormats: any[] = [];
  const mp4Formats: any[] = [];
  const audioFormats: any[] = [];

  for (const f of rawFormats) {
    if (!f || !f.url || typeof f.url !== 'string') continue;
    if (!f.url.startsWith('http://') && !f.url.startsWith('https://')) continue;
    const protocol = String(f.protocol || '').toLowerCase();
    const ext = String(f.ext || '').toLowerCase();
    const rawVcodec = typeof f.vcodec === 'string' ? f.vcodec.toLowerCase() : '';
    const rawAcodec = typeof f.acodec === 'string' ? f.acodec.toLowerCase() : '';
    // Instagram progressive MP4 formats omit vcodec/acodec fields; treat them as muxed video+audio
    const isUnknownMuxedMp4 = ext === 'mp4' && !rawVcodec && !rawAcodec && !protocol.includes('m3u8');
    const hasVideo = isUnknownMuxedMp4 || (rawVcodec !== 'none' && rawVcodec !== '');
    const hasAudio = isUnknownMuxedMp4 || (rawAcodec !== 'none' && rawAcodec !== '');
    const isHls =
      protocol.includes('m3u8') ||
      protocol.includes('hls') ||
      f.url.toLowerCase().includes('.m3u8');
    const isHevc =
      rawVcodec.includes('h265') ||
      rawVcodec.includes('hevc') ||
      rawVcodec.includes('hev1') ||
      rawVcodec.includes('bytevc1') ||
      String(f.format_id || '').toLowerCase().includes('bytevc1');
    const isH264 =
      rawVcodec.includes('h264') ||
      rawVcodec.includes('avc1') ||
      String(f.format_id || '').toLowerCase().includes('h264');
    const codecScore = isH264 ? 3 : isHevc ? 0 : isUnknownMuxedMp4 ? 2 : 1;

    const headers = {
      ...globalHeaders,
      ...sanitizeUpstreamHeaders(f.http_headers, f.cookies || info.cookies),
    };

    const height = Number(f.height || 0);
    const bitrate = Number(f.tbr || f.abr || f.vbr || 0);
    const fps = Number(f.fps || 0);

    if (isHls) {
      const token = registerProxyToken(f.url, headers, 'hls');
      const labelBase =
        height > 0
          ? `${height}p${fps >= 50 ? `${Math.round(fps)}` : ''} (HLS)`
          : hasVideo
            ? '自動 (HLS)'
            : '音声 (HLS)';
      hlsFormats.push({
        id: `hls-${f.format_id || height || Math.random().toString(36).slice(2, 7)}`,
        url: f.url,
        proxyUrl: `/api/proxy/hls?t=${token}`,
        label: labelBase,
        height: height || 0,
        bitrate: bitrate ? Math.round(bitrate) : undefined,
        fps: fps ? Math.round(fps) : undefined,
        codecScore,
        protocol: hasVideo ? 'hls' : 'audio',
        ext: 'm3u8',
        hasAudio: hasAudio || hasVideo,
        hasVideo,
        isAudioOnly: !hasVideo && hasAudio,
        mimeType: 'application/vnd.apple.mpegurl',
        source: 'yt-dlp',
      });
    } else if (hasVideo && hasAudio && (ext === 'mp4' || ext === 'webm')) {
      const token = registerProxyToken(f.url, headers, 'media');
      const codecNote = isHevc ? ' HEVC' : '';
      mp4Formats.push({
        id: `mp4-${f.format_id || height || Math.random().toString(36).slice(2, 7)}`,
        url: f.url,
        proxyUrl: `/api/proxy/media?t=${token}`,
        label: height > 0 ? `${height}p (${ext.toUpperCase()}${codecNote})` : `標準 (${ext.toUpperCase()}${codecNote})`,
        height: height || 360,
        bitrate: bitrate ? Math.round(bitrate) : undefined,
        fps: fps ? Math.round(fps) : undefined,
        codecScore,
        protocol: 'mp4',
        ext,
        hasAudio: true,
        hasVideo: true,
        mimeType: ext === 'webm' ? 'video/webm' : 'video/mp4',
        source: 'yt-dlp',
      });
    } else if (!hasVideo && hasAudio) {
      const token = registerProxyToken(f.url, headers, 'media');
      audioFormats.push({
        id: `audio-${f.format_id || Math.round(bitrate)}`,
        url: f.url,
        proxyUrl: `/api/proxy/media?t=${token}`,
        label: bitrate ? `${Math.round(bitrate)}kbps (${ext.toUpperCase()})` : `音声 (${ext.toUpperCase()})`,
        height: 0,
        bitrate: bitrate ? Math.round(bitrate) : undefined,
        codecScore: 1,
        protocol: 'audio',
        ext,
        hasAudio: true,
        hasVideo: false,
        isAudioOnly: true,
        mimeType: ext === 'webm' ? 'audio/webm' : 'audio/mp4',
        source: 'yt-dlp',
      });
    }
  }

  // Also check top-level manifest_url or direct url returned by yt-dlp
  let topHlsUrl = '';
  let topHlsProxyUrl = '';
  if (typeof info.manifest_url === 'string' && info.manifest_url.includes('.m3u8')) {
    const token = registerProxyToken(info.manifest_url, globalHeaders, 'hls');
    topHlsUrl = info.manifest_url;
    topHlsProxyUrl = `/api/proxy/hls?t=${token}`;
  } else if (typeof info.url === 'string' && info.url.includes('.m3u8')) {
    const token = registerProxyToken(info.url, globalHeaders, 'hls');
    topHlsUrl = info.url;
    topHlsProxyUrl = `/api/proxy/hls?t=${token}`;
  }

  // Dedupe & sort highest quality first
  const dedupe = (arr: any[]) => {
    const seen = new Set<string>();
    return arr.filter((item) => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });
  };

  const sortedHls = dedupe(hlsFormats)
    .filter((f) => f.hasVideo)
    .sort((a, b) => (b.codecScore || 0) - (a.codecScore || 0) || b.height - a.height || (b.bitrate || 0) - (a.bitrate || 0));

  const sortedMp4 = dedupe(mp4Formats).sort(
    (a, b) => (b.codecScore || 0) - (a.codecScore || 0) || b.height - a.height || (b.bitrate || 0) - (a.bitrate || 0)
  );

  const sortedAudio = dedupe(audioFormats).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

  if (!topHlsUrl && sortedHls.length > 0) {
    topHlsUrl = sortedHls[0].url;
    topHlsProxyUrl = sortedHls[0].proxyUrl;
  } else if (topHlsUrl && !sortedHls.some((f) => f.url === topHlsUrl)) {
    sortedHls.unshift({
      id: 'hls-master',
      url: topHlsUrl,
      proxyUrl: topHlsProxyUrl,
      label: '自動 (HLS Master)',
      height: 1080,
      protocol: 'hls',
      ext: 'm3u8',
      hasAudio: true,
      hasVideo: true,
      mimeType: 'application/vnd.apple.mpegurl',
      source: 'yt-dlp',
    });
  }

  // If yt-dlp returned a direct single MP4 URL without populated formats array
  if (sortedHls.length === 0 && sortedMp4.length === 0 && typeof info.url === 'string' && info.url.startsWith('http')) {
    const token = registerProxyToken(info.url, globalHeaders, 'media');
    sortedMp4.push({
      id: 'direct-0',
      url: info.url,
      proxyUrl: `/api/proxy/media?t=${token}`,
      label: info.height ? `${info.height}p (MP4)` : '標準 (MP4)',
      height: Number(info.height || 720),
      protocol: 'mp4',
      ext: String(info.ext || 'mp4'),
      hasAudio: true,
      hasVideo: true,
      mimeType: 'video/mp4',
      source: 'yt-dlp',
    });
  }

  const rawThumb = String(info.thumbnail || '');
  const thumb =
    platform === 'youtube' && rawThumb.includes('i.ytimg.com')
      ? rawThumb
      : makeProxiedImageUrl(rawThumb) || rawThumb;

  return {
    platform,
    sourceUrl: String(info.webpage_url || sourceUrl),
    videoId: platform === 'youtube' ? String(info.id || '') : undefined,
    title: String(info.title || `${platform} 動画`),
    description: typeof info.description === 'string' ? info.description.slice(0, 1500) : '',
    channelName: String(info.uploader || info.channel || info.uploader_id || platform),
    channelId: info.channel_id ? String(info.channel_id) : undefined,
    views: formatCompactCount(info.view_count),
    likes: info.like_count ? Number(info.like_count).toLocaleString('ja-JP') : undefined,
    published: formatUploadDate(info.upload_date),
    duration: formatDuration(info.duration),
    durationSec: Number.isFinite(Number(info.duration)) ? Number(info.duration) : undefined,
    thumbnail: thumb,
    isLive: Boolean(info.is_live),
    hlsManifestUrl: topHlsUrl || undefined,
    hlsProxyUrl: topHlsProxyUrl || undefined,
    formats: [...sortedHls, ...sortedMp4],
    audioFormats: sortedAudio,
    engine: 'yt-dlp',
    extractorNote:
      sortedHls.length > 0
        ? `HLSストリームを ${sortedHls.length} 件抽出しました`
        : sortedMp4.length > 0
          ? 'この配信元はHLSではなくMP4ストリームで提供されているため、MP4形式で再生します'
          : '再生可能なストリームが見つかりませんでした',
  };
}

// ---------------------------------------------------------------------------
// Express App & Routes
// ---------------------------------------------------------------------------

const app = express();
app.disable('x-powered-by');
app.use('/api/line/messages/upload', express.json({ limit: '25mb' }));
app.use('/api/os/drop', express.json({ limit: '8mb' }));
app.use('/api/os/apps/publish', express.json({ limit: '512kb' }));
app.use('/api/os/drafts', express.json({ limit: '512kb' }));
app.use('/api/os/paste', express.json({ limit: '256kb' }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (_req: Request, res: Response) => {
  const status = await getYtDlpStatus();
  res.json({
    ok: true,
    ytdlpAvailable: status.available,
    ytdlpVersion: status.version,
  });
});

// ---------------------------------------------------------------------------
// Live discovery & short-lived caches for Instagram feeds/search
// ---------------------------------------------------------------------------

const FEED_CACHE_TTL_MS = 15 * 60 * 1000;
const INFO_CACHE_TTL_MS = 10 * 60 * 1000;
const searchFeedCache = new Map<string, { items: any[]; expiresAt: number }>();
const videoInfoCache = new Map<string, { info: any; expiresAt: number }>();

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

const INSTAGRAM_TREND_QUERIES = [
  '人気 リール japan',
  'おすすめ リール 動画',
  'カフェ グルメ reel',
  '旅行 絶景 reel',
  '猫 動物 reel',
  'ファッション 音楽 reel',
];

async function getCachedVideoInfo(url: string, platform: Platform): Promise<any | null> {
  const hit = videoInfoCache.get(url);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.info;
  }
  try {
    const args = ['--dump-single-json', '--no-playlist'];
    if (platform === 'youtube') {
      args.push('--extractor-args', 'youtube:player_client=android_vr,ios,android,web');
    }
    args.push('--', url);
    const stdout = await runYtDlp(args, 12000);
    const info = JSON.parse(stdout);
    if (videoInfoCache.size > 300) {
      const oldest = videoInfoCache.keys().next().value;
      if (oldest) videoInfoCache.delete(oldest);
    }
    videoInfoCache.set(url, { info, expiresAt: Date.now() + INFO_CACHE_TTL_MS });
    return info;
  } catch {
    return null;
  }
}

interface DiscoveredMediaRef {
  url: string;
  title?: string;
  user?: string;
  duration?: string;
  thumbnail?: string;
}

function cleanYahooAnchorText(raw: string): { title?: string; duration?: string } {
  const plain = decodeHtmlEntities(
    raw
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
  if (!plain) return {};
  const durMatch = plain.match(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/);
  if (plain.length <= 20 && durMatch && /\d+分|\d+秒/.test(plain)) {
    return { duration: durMatch[1] };
  }
  const stripped = plain
    .replace(/\s*[-|｜]\s*Instagram.*$/i, '')
    .replace(/\s+Instagram\s*$/i, '')
    .trim();
  return {
    title: stripped || undefined,
    duration: durMatch ? durMatch[1] : undefined,
  };
}

const yahooDiscoveryCache = new Map<string, { refs: DiscoveredMediaRef[]; expiresAt: number }>();
const YAHOO_CACHE_TTL_MS = 25 * 60 * 1000;
const PROVIDER_COOLDOWN_MS = 60 * 1000;
let yahooVideoCooldownUntil = 0;
let yahooWebCooldownUntil = 0;
let lastGoodInstagramItems: any[] = [];

// Tier 1 (Primary): Yahoo JP Video Search -> returns up to 20 Instagram reels with thumbnails & durations in <1s
async function discoverInstagramViaYahooVideo(
  keyword: string,
  maxUrls: number,
  page = 1
): Promise<{ refs: DiscoveredMediaRef[]; rateLimited: boolean }> {
  if (Date.now() < yahooVideoCooldownUntil) {
    return { refs: [], rateLimited: true };
  }
  const startOffset = Math.max(0, page - 1) * 20 + 1;
  const cacheKey = `ig_video:${keyword}:${startOffset}`;
  const cached = yahooDiscoveryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { refs: cached.refs.slice(0, maxUrls), rateLimited: false };
  }

  const queries = [`instagram ${keyword}`, `instagram reel ${keyword}`];
  const map = new Map<string, DiscoveredMediaRef>();
  let rateLimited = false;

  for (const searchQuery of queries) {
    const target = `https://search.yahoo.co.jp/video/search?p=${encodeURIComponent(searchQuery)}&b=${startOffset}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(target, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'ja-JP,ja;q=0.9,en;q=0.8',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (response.status === 429) {
        yahooVideoCooldownUntil = Date.now() + PROVIDER_COOLDOWN_MS;
        rateLimited = true;
        break;
      }
      if (!response.ok) continue;
      const html = await response.text();
      const cards = html.split('<div class="sw-Card sw-ThumbnailListItem">').slice(1);
      for (const rawCard of cards) {
        const card = rawCard.slice(0, 4000);
        const urlMatch = card.match(
          /href="(https:\/\/www\.instagram\.com\/reel\/([A-Za-z0-9_-]{6,20})[^"]*)"/
        );
        if (!urlMatch) continue;
        const canonical = `https://www.instagram.com/reel/${urlMatch[2]}/`;
        if (map.has(canonical)) continue;
        const imgMatch = card.match(/https:\/\/msp\.c\.yimg\.jp\/[^"'\s)]+/);
        const durMatch =
          card.match(/<span[^>]*class="[^"]*(?:Duration|time|Time)[^"]*"[^>]*>([^<]+)</) ||
          card.match(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/);
        const titleRaw =
          card.match(/sw-Card__titleMain[^>]*>([\s\S]*?)<\/div>/)?.[1] ||
          card.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] ||
          '';
        const cleanedTitle = decodeHtmlEntities(
          titleRaw
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim()
        )
          .replace(/\s*[-|｜]\s*Instagram.*$/i, '')
          .trim();

        map.set(canonical, {
          url: canonical,
          title: cleanedTitle || undefined,
          duration: durMatch ? durMatch[1].trim() : undefined,
          thumbnail: imgMatch ? decodeHtmlEntities(imgMatch[0]) : undefined,
        });
      }
      if (map.size > 0) break;
    } catch {
      clearTimeout(timer);
    }
  }

  const refs = [...map.values()];
  if (refs.length > 0) {
    yahooDiscoveryCache.set(cacheKey, { refs, expiresAt: Date.now() + YAHOO_CACHE_TTL_MS });
  }
  return { refs: refs.slice(0, maxUrls), rateLimited };
}

// Tier 2 (Fallback): Yahoo JP Web Search
async function discoverInstagramUrlsViaYahooJp(
  keyword: string,
  maxUrls: number,
  page = 1
): Promise<{ refs: DiscoveredMediaRef[]; rateLimited: boolean }> {
  if (Date.now() < yahooWebCooldownUntil) {
    return { refs: [], rateLimited: true };
  }
  const startOffset = Math.max(0, page - 1) * 10 + 1;
  const cacheKey = `instagram:${keyword}:${startOffset}`;
  const cached = yahooDiscoveryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { refs: cached.refs.slice(0, maxUrls), rateLimited: false };
  }

  const queries = [`site:instagram.com/reel ${keyword}`, `site:instagram.com ${keyword} reel`];
  const map = new Map<string, DiscoveredMediaRef>();
  let rateLimited = false;

  for (const searchQuery of queries) {
    const target = `https://search.yahoo.co.jp/search?p=${encodeURIComponent(searchQuery)}&b=${startOffset}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(target, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'ja-JP,ja;q=0.9,en;q=0.8',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (response.status === 429) {
        yahooWebCooldownUntil = Date.now() + PROVIDER_COOLDOWN_MS;
        rateLimited = true;
        break;
      }
      if (!response.ok) continue;
      const html = await response.text();
      const anchorRe =
        /<a[^>]+href="(https:\/\/www\.instagram\.com\/(?:reel|p)\/([A-Za-z0-9_-]{6,20})[^"]*)"[^>]*>([\s\S]*?)<\/a>/g;
      for (const m of html.matchAll(anchorRe)) {
        const canonical = `https://www.instagram.com/reel/${m[2]}/`;
        const meta = cleanYahooAnchorText(m[3]);
        const existing = map.get(canonical);
        if (!existing) {
          map.set(canonical, {
            url: canonical,
            title: meta.title,
            duration: meta.duration,
          });
        } else {
          if (!existing.title && meta.title) existing.title = meta.title;
          if (!existing.duration && meta.duration) existing.duration = meta.duration;
        }
      }
      const bareRe = /instagram\.com\/(?:reel|p)\/([A-Za-z0-9_-]{6,20})/g;
      for (const m of html.matchAll(bareRe)) {
        const canonical = `https://www.instagram.com/reel/${m[1]}/`;
        if (!map.has(canonical)) {
          map.set(canonical, { url: canonical });
        }
      }
      if (map.size > 0) break;
    } catch {
      clearTimeout(timer);
    }
  }

  const refs = [...map.values()];
  if (refs.length > 0) {
    yahooDiscoveryCache.set(cacheKey, { refs, expiresAt: Date.now() + YAHOO_CACHE_TTL_MS });
  }
  return { refs: refs.slice(0, maxUrls), rateLimited };
}

function makeInstagramItemFromRef(ref: DiscoveredMediaRef, keyword: string): any {
  const id = crypto.createHash('sha1').update(ref.url).digest('hex').slice(0, 12);
  const shortCode = ref.url.match(/\/reel\/([^/]+)/)?.[1] || id;
  const thumb = ref.thumbnail ? makeProxiedImageUrl(ref.thumbnail) || '' : '';
  return {
    id,
    platform: 'instagram',
    url: ref.url,
    title: ref.title || (keyword ? `${keyword} (Instagram ${shortCode.slice(0, 8)})` : 'Instagram リール'),
    channelName: ref.user ? `@${ref.user}` : 'Instagram',
    duration: ref.duration,
    thumbnail: thumb,
    isLive: false,
    source: 'yt-dlp',
  };
}

async function fetchInstagramFeedOrSearch(
  rawQuery: string,
  limit: number,
  page = 1
): Promise<{ items: any[]; note?: string; hasMore: boolean }> {
  const q = rawQuery.trim();
  const safePage = Math.max(1, Math.min(page, 20));
  const effectiveKeyword = q
    ? q.replace(/^[@#]/, '')
    : INSTAGRAM_TREND_QUERIES[(safePage - 1) % INSTAGRAM_TREND_QUERIES.length];
  const sourcePage = q ? safePage : Math.floor((safePage - 1) / INSTAGRAM_TREND_QUERIES.length) + 1;
  const cacheKey = `ig:${effectiveKeyword}:${limit}:p${sourcePage}`;
  const hit = searchFeedCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return { items: hit.items, hasMore: true };
  }

  const discoverCount = Math.min(Math.max(limit, 20), 28);

  // Tier 1: Fast Yahoo JP Video Search (up to 20 reels with real thumbnails & durations, no yt-dlp overhead)
  const videoRes = await discoverInstagramViaYahooVideo(effectiveKeyword, discoverCount, sourcePage);
  if (videoRes.refs.length > 0) {
    const items = videoRes.refs
      .map((r) => makeInstagramItemFromRef(r, q))
      .slice(0, Math.max(limit, 20));
    searchFeedCache.set(cacheKey, { items, expiresAt: Date.now() + FEED_CACHE_TTL_MS });
    if (!q) {
      const seen = new Set(lastGoodInstagramItems.map((x) => x.url));
      for (const it of items) {
        if (!seen.has(it.url)) {
          lastGoodInstagramItems.push(it);
          seen.add(it.url);
        }
      }
      if (lastGoodInstagramItems.length > 80) {
        lastGoodInstagramItems = lastGoodInstagramItems.slice(-80);
      }
    }
    return {
      items,
      hasMore: videoRes.refs.length >= 6 || !q,
    };
  }

  // Tier 2: Yahoo JP Web Search fallback
  const webRes = await discoverInstagramUrlsViaYahooJp(effectiveKeyword, discoverCount, sourcePage);
  if (webRes.refs.length > 0) {
    const hydrateLimit = Math.min(webRes.refs.length, 6);
    const hydrated = await Promise.all(
      webRes.refs.slice(0, hydrateLimit).map(async (ref) => {
        const info = await getCachedVideoInfo(ref.url, 'instagram');
        return info ? mapYtDlpEntryToMediaItem(info, 'instagram') : null;
      })
    );
    const seenUrls = new Set<string>();
    const items: any[] = [];
    for (const it of [
      ...hydrated.filter(Boolean),
      ...webRes.refs.slice(hydrateLimit).map((r) => makeInstagramItemFromRef(r, q)),
    ]) {
      if (!it || !it.url || seenUrls.has(it.url)) continue;
      seenUrls.add(it.url);
      items.push(it);
      if (items.length >= Math.max(limit, 20)) break;
    }
    if (items.length > 0) {
      searchFeedCache.set(cacheKey, { items, expiresAt: Date.now() + FEED_CACHE_TTL_MS });
      return { items, hasMore: true };
    }
  }

  // Tier 3: Direct Instagram profile fallback via yt-dlp when query looks like a username
  const cleanHandle = q.replace(/^@/, '');
  if (cleanHandle && /^[A-Za-z0-9._]{3,30}$/.test(cleanHandle)) {
    try {
      const stdout = await runYtDlp(
        [
          '--flat-playlist',
          '--dump-json',
          '--playlist-start',
          String((safePage - 1) * limit + 1),
          '--playlist-end',
          String(safePage * limit),
          '--',
          `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`,
        ],
        14000
      );
      const profileItems = stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          try {
            return mapYtDlpEntryToMediaItem(JSON.parse(line), 'instagram');
          } catch {
            return null;
          }
        })
        .filter(Boolean);
      if (profileItems.length > 0) {
        searchFeedCache.set(cacheKey, { items: profileItems, expiresAt: Date.now() + FEED_CACHE_TTL_MS });
        return { items: profileItems, hasMore: profileItems.length >= 4 };
      }
    } catch {
      // ignore profile login wall
    }
  }

  // Tier 4: Serve cached real trend reels if default feed hits a temporary upstream limit
  if (!q && lastGoodInstagramItems.length > 0) {
    return { items: lastGoodInstagramItems.slice(0, Math.max(limit, 12)), hasMore: false };
  }

  const allRateLimited = videoRes.rateLimited && webRes.rateLimited;
  return {
    items: [],
    hasMore: false,
    note:
      safePage === 1
        ? allRateLimited
          ? 'Instagramの検索APIが現在一時制限中です。数秒後にもう一度お試しいただくか、リール/投稿/ライブURLを直接貼り付けてください。'
          : q
            ? `「${q}」に一致するInstagramリールが見つかりませんでした。別のキーワードかURL直接入力をお試しください。`
            : '公開Instagramリールを取得できませんでした。検索またはURL入力をお試しください。'
        : undefined,
  };
}

// Search endpoint for YouTube (yt-dlp fallback) and Instagram (feed + keyword + infinite page)
app.get('/api/search', async (req: Request, res: Response) => {
  try {
    const rawPlatform = String(req.query.platform || 'all').toLowerCase();
    const platform = (['all', 'youtube', 'instagram'].includes(rawPlatform)
      ? rawPlatform
      : 'all') as 'all' | Platform;
    const q = String(req.query.q || '').trim();
    const isLiveFilter = req.query.live === '1';
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 40);
    const page = Math.max(1, Math.min(Number(req.query.page) || 1, 20));

    if (q.length > 200) {
      res.status(400).json({ error: '検索キーワードは200文字以内で入力してください。' });
      return;
    }
    if (platform === 'youtube' && !q) {
      res.status(400).json({ error: '検索キーワードを入力してください。' });
      return;
    }

    const items: any[] = [];
    const meta: Array<{ platform: Platform; count: number; ok: boolean; note?: string; hasMore?: boolean }> = [];
    const tasks: Array<Promise<void>> = [];

    if ((platform === 'youtube' || platform === 'all') && q && page === 1) {
      tasks.push(
        (async () => {
          try {
            const stdout = await runYtDlp(
              ['--flat-playlist', '--dump-json', '--no-playlist', '--', `ytsearch${limit}:${q}`],
              22000
            );
            const parsed = stdout
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line) => {
                try {
                  return mapYtDlpEntryToMediaItem(JSON.parse(line), 'youtube');
                } catch {
                  return null;
                }
              })
              .filter(Boolean);
            items.push(...parsed);
            meta.push({ platform: 'youtube', count: parsed.length, ok: true, hasMore: false });
          } catch (err) {
            meta.push({
              platform: 'youtube',
              count: 0,
              ok: false,
              note: err instanceof Error ? err.message.slice(0, 140) : 'YouTube検索エラー',
            });
          }
        })()
      );
    }

    if (platform === 'instagram' || platform === 'all') {
      tasks.push(
        (async () => {
          try {
            if (isLiveFilter && !q) {
              const liveRes = await fetchInstagramLiveDiscovery(Math.min(limit, 4));
              items.push(...liveRes.items);
              meta.push({
                platform: 'instagram',
                count: liveRes.items.length,
                ok: true,
                hasMore: false,
                note: liveRes.note,
              });
              return;
            }
            const igLimit = platform === 'all' ? Math.min(limit, 12) : Math.min(limit, 24);
            const resData = await fetchInstagramFeedOrSearch(q, igLimit, page);
            items.push(...resData.items);
            meta.push({
              platform: 'instagram',
              count: resData.items.length,
              ok: true,
              hasMore: resData.hasMore,
              note: resData.note,
            });
          } catch {
            meta.push({
              platform: 'instagram',
              count: 0,
              ok: false,
              hasMore: false,
              note: 'Instagramの取得に失敗しました。リール/投稿/ライブURLを直接入力してください。',
            });
          }
        })()
      );
    }

    await Promise.all(tasks);
    const hasMore = meta.some((m) => m.hasMore);
    res.json({ items, meta, hasMore, page });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : '検索中にエラーが発生しました。',
    });
  }
});

async function fetchInstagramLiveDiscovery(
  maxUrls: number
): Promise<{ items: any[]; note?: string }> {
  const query = 'site:instagram.com /live 日本';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const r = await fetch(`https://search.yahoo.co.jp/search?p=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'ja-JP,ja;q=0.9,en;q=0.8',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!r.ok) {
      return {
        items: [],
        note:
          r.status === 429
            ? 'Instagramライブ検索元が現在一時的なアクセス制限（429）中です。配信中のURLを直接入力してください。'
            : 'Instagramライブの一覧取得に失敗しました。配信URLを直接入力してください。',
      };
    }
    const html = await r.text();
    const seen = new Set<string>();
    const urls: string[] = [];
    for (const m of html.matchAll(/instagram\.com\/([A-Za-z0-9._-]+)\/live/g)) {
      const canonical = `https://www.instagram.com/${m[1]}/live/`;
      if (!seen.has(canonical)) {
        seen.add(canonical);
        urls.push(canonical);
        if (urls.length >= maxUrls) break;
      }
    }
    if (urls.length === 0) {
      return {
        items: [],
        note: '現在公開中のInstagramライブは見つかりませんでした。https://www.instagram.com/ユーザー名/live/ を直接入力して再生できます。',
      };
    }
    const hydrated = await Promise.all(
      urls.map(async (u) => {
        const info = await getCachedVideoInfo(u, 'instagram');
        return info ? mapYtDlpEntryToMediaItem(info, 'instagram') : null;
      })
    );
    const active = hydrated.filter((item) => item && item.isLive);
    return {
      items: active,
      note:
        active.length === 0
          ? '検出されたInstagramライブは現在終了またはログイン制限中です。配信中のURLを直接入力してください。'
          : undefined,
    };
  } catch {
    clearTimeout(timer);
    return {
      items: [],
      note: 'Instagramライブの検索がタイムアウトしました。配信URLを直接入力してください。',
    };
  }
}

// Extract HLS & direct stream formats from a single YouTube / Instagram URL
app.post('/api/extract', async (req: Request, res: Response) => {
  try {
    const rawUrl = String(req.body?.url || '').trim();
    if (!rawUrl || rawUrl.length > 1000) {
      res.status(400).json({ error: '有効なURLを入力してください。' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'URLの形式が正しくありません。' });
      return;
    }

    const platform = detectPlatformFromUrl(parsedUrl.href);
    if (!platform) {
      res.status(400).json({
        error: 'YouTubeまたはInstagramのURLのみ対応しています。',
      });
      return;
    }

    const isLiveUrl = /\/live(\/|$)/i.test(parsedUrl.pathname);

    // Reuse cached metadata from search hydration when available (skip cache for live URLs)
    const cached = !isLiveUrl ? videoInfoCache.get(parsedUrl.href) : undefined;
    let info: any;
    if (cached && cached.expiresAt > Date.now()) {
      info = cached.info;
    } else {
      const args = ['--dump-single-json', '--no-playlist'];
      if (platform === 'youtube') {
        args.push('--extractor-args', 'youtube:player_client=android_vr,ios,android,web');
      }
      args.push('--', parsedUrl.href);
      const stdout = await runYtDlp(args, 30000);
      info = JSON.parse(stdout);
      if (!isLiveUrl) {
        videoInfoCache.set(parsedUrl.href, { info, expiresAt: Date.now() + INFO_CACHE_TTL_MS });
      }
    }
    const stream = buildExtractedStream(info, parsedUrl.href, platform);
    res.json(stream);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    let friendly = 'ストリームの抽出に失敗しました。';
    if (
      rawMsg.includes('not currently live') ||
      rawMsg.includes('is not live') ||
      rawMsg.includes('offline') ||
      rawMsg.includes('The channel is not currently live')
    ) {
      friendly = 'このアカウントは現在ライブ配信していません。配信中に再度お試しください。';
    } else if (rawMsg.includes('Sign in') || rawMsg.includes('login') || rawMsg.includes('cookies')) {
      friendly = 'この動画/ライブはログインが必要なため、公開配信のURLでお試しください（またはサーバー側にcookies設定が必要です）。';
    } else if (rawMsg.includes('Video unavailable') || rawMsg.includes('not available')) {
      friendly = 'この動画またはライブ配信は非公開・終了・削除されています。';
    } else if (rawMsg.includes('No video formats found')) {
      friendly = 'この投稿は画像のみのため、動画を抽出できません。';
    } else if (rawMsg.includes('timed out') || rawMsg.includes('ETIMEDOUT')) {
      friendly = '抽出処理がタイムアウトしました。もう一度お試しください。';
    }
    res.status(502).json({ error: friendly });
  }
});

// Register an allowlisted media/HLS URL for opaque token-based proxy playback
app.post('/api/proxy/register', async (req: Request, res: Response) => {
  try {
    const rawUrl = String(req.body?.url || '').trim();
    const rawAudioUrl = String(req.body?.audioUrl || '').trim();
    const kindHint = req.body?.kind === 'hls' ? 'hls' : 'media';

    if (!rawUrl || rawUrl.length > 4000) {
      res.status(400).json({ error: '有効なストリームURLを指定してください。' });
      return;
    }

    const safeMain = await assertSafeUpstreamUrl(rawUrl, MEDIA_CDN_SUFFIXES, false);
    const isHls = kindHint === 'hls' || /\.m3u8(\?|$)/i.test(safeMain.href);
    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    };
    const token = registerProxyToken(safeMain.href, headers, isHls ? 'hls' : 'media');
    const proxyUrl = isHls ? `/api/proxy/hls?t=${token}` : `/api/proxy/media?t=${token}`;

    let audioProxyUrl: string | undefined;
    if (rawAudioUrl && rawAudioUrl.length <= 4000) {
      try {
        const safeAudio = await assertSafeUpstreamUrl(rawAudioUrl, MEDIA_CDN_SUFFIXES, false);
        const audioToken = registerProxyToken(safeAudio.href, headers, 'media');
        audioProxyUrl = `/api/proxy/media?t=${audioToken}`;
      } catch {
        // leave audioProxyUrl undefined if invalid
      }
    }

    res.json({ proxyUrl, audioProxyUrl });
  } catch {
    res.status(400).json({ error: '許可されていないストリーム配信元です。' });
  }
});

// HLS manifest proxy (.m3u8) — rewrites segment/variant/key URIs to opaque server tokens
app.get('/api/proxy/hls', async (req: Request, res: Response) => {
  try {
    const token = String(req.query.t || '');
    const entry = getProxyToken(token);
    if (!entry) {
      res.status(404).send('Stream token expired or invalid');
      return;
    }

    const { response, finalUrl } = await fetchWithValidatedRedirects(
      entry.url,
      entry.headers,
      MEDIA_CDN_SUFFIXES,
      15000,
      false
    );
    if (!response.ok) {
      res.status(response.status).send(`Upstream HLS HTTP ${response.status}`);
      return;
    }

    const text = await response.text();
    const rewriteUri = (rawUri: string): string => {
      try {
        const resolved = new URL(rawUri, finalUrl).href;
        if (!resolved.startsWith('http://') && !resolved.startsWith('https://')) {
          return rawUri;
        }
        const isPlaylist = /\.m3u8(\?|$)/i.test(resolved);
        const subToken = registerProxyToken(
          resolved,
          entry.headers,
          isPlaylist ? 'hls' : 'media'
        );
        return isPlaylist ? `/api/proxy/hls?t=${subToken}` : `/api/proxy/media?t=${subToken}`;
      } catch {
        return rawUri;
      }
    };

    const rewritten = text
      .split(/\r?\n/)
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return line;
        if (trimmed.startsWith('#')) {
          return line.replace(/URI="([^"]+)"/g, (_match, uri) => `URI="${rewriteUri(uri)}"`);
        }
        return rewriteUri(trimmed);
      })
      .join('\n');

    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(rewritten);
  } catch (err) {
    res.status(502).send(err instanceof Error ? err.message : 'HLS proxy error');
  }
});

// Media segment / MP4 proxy with Range header support
app.get('/api/proxy/media', async (req: Request, res: Response) => {
  try {
    const token = String(req.query.t || '');
    const entry = getProxyToken(token);
    if (!entry) {
      res.status(404).send('Media token expired or invalid');
      return;
    }

    const headers: Record<string, string> = { ...entry.headers };
    const range = req.headers.range;
    if (typeof range === 'string' && /^bytes=\d*-\d*$/.test(range)) {
      headers.Range = range;
    }

    const { response } = await fetchWithValidatedRedirects(
      entry.url,
      headers,
      MEDIA_CDN_SUFFIXES,
      20000,
      false
    );

    const statusCode = response.status === 206 ? 206 : response.ok ? 200 : response.status;
    res.status(statusCode);

    const passHeaders = ['content-type', 'content-length', 'content-range', 'accept-ranges'];
    for (const h of passHeaders) {
      const val = response.headers.get(h);
      if (val) res.setHeader(h, val);
    }
    if (!response.headers.get('accept-ranges')) {
      res.setHeader('Accept-Ranges', 'bytes');
    }
    const ct = (response.headers.get('content-type') || '').toLowerCase();
    const isHlsTarget = /\.m3u8(\?|$)/i.test(entry.url);
    const isFlvTarget = /\.flv(\?|$)/i.test(entry.url);
    if (!ct || ct === 'application/octet-stream') {
      res.setHeader(
        'Content-Type',
        isHlsTarget
          ? 'application/vnd.apple.mpegurl'
          : isFlvTarget
            ? 'video/x-flv'
            : 'video/mp4'
      );
    }
    res.setHeader('Cache-Control', 'no-store');

    if (!response.body) {
      res.end();
      return;
    }
    const reader = response.body.getReader();
    req.on('close', () => {
      reader.cancel().catch(() => {});
    });
    while (true) {
      const { done, value } = await reader.read();
      if (done || res.writableEnded || res.destroyed) break;
      res.write(Buffer.from(value));
    }
    if (!res.writableEnded) res.end();
  } catch {
    if (!res.headersSent) {
      res.status(502).send('Media proxy error');
    } else {
      res.end();
    }
  }
});

// Thumbnail image proxy (allowlisted image CDNs only)
app.get('/api/proxy/image', async (req: Request, res: Response) => {
  try {
    const rawUrl = String(req.query.u || '');
    if (!rawUrl || rawUrl.length > 1500) {
      res.status(400).end();
      return;
    }
    const { response } = await fetchWithValidatedRedirects(
      rawUrl,
      {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
      },
      IMAGE_CDN_SUFFIXES,
      10000,
      false
    );
    if (!response.ok) {
      res.status(404).end();
      return;
    }
    const ct = response.headers.get('content-type') || '';
    if (!ct.toLowerCase().startsWith('image/')) {
      res.status(415).end();
      return;
    }
    const buf = Buffer.from(await response.arrayBuffer());
    res.setHeader('Content-Type', ct);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buf);
  } catch {
    res.status(404).end();
  }
});

// Base64 thumbnail proxy (returns { dataUrl: "data:image/...;base64,..." })
app.get('/api/proxy/image-base64', async (req: Request, res: Response) => {
  try {
    const rawUrl = String(req.query.u || '');
    if (!rawUrl || rawUrl.length > 1500) {
      res.status(400).json({ error: 'Invalid image URL' });
      return;
    }
    const { response } = await fetchWithValidatedRedirects(
      rawUrl,
      {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
      },
      IMAGE_CDN_SUFFIXES,
      10000,
      false
    );
    if (!response.ok) {
      res.status(404).json({ error: 'Thumbnail unavailable' });
      return;
    }
    const ctRaw = (response.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
    if (!ctRaw.startsWith('image/')) {
      res.status(415).json({ error: 'Not an image' });
      return;
    }
    const maxBytes = 4 * 1024 * 1024;
    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > maxBytes) {
      res.status(413).json({ error: 'Image too large' });
      return;
    }
    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.length === 0 || buf.length > maxBytes) {
      res.status(413).json({ error: 'Image size out of range' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({ dataUrl: `data:${ctRaw};base64,${buf.toString('base64')}` });
  } catch {
    res.status(404).json({ error: 'Thumbnail fetch failed' });
  }
});

// Instagram comments & replies endpoint (yt-dlp --write-comments with 5-min cache)
interface IgCommentItem {
  id: string;
  author: string;
  authorId: string;
  text: string;
  timestamp: number | null;
  likeCount: number;
  parentId: string;
  replies: IgCommentItem[];
}

interface IgCommentsPayload {
  ok: boolean;
  url: string;
  totalCount: number;
  fetchedCount: number;
  comments: IgCommentItem[];
  note: string;
}

const igCommentsCache = new Map<string, { data: IgCommentsPayload; expiresAt: number }>();

app.get('/api/instagram/comments', async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  const forceRefresh = req.query.refresh === '1';
  if (!rawUrl || detectPlatformFromUrl(rawUrl) !== 'instagram') {
    res.status(400).json({ ok: false, error: '有効なInstagramのURLを指定してください。' });
    return;
  }

  let canonicalUrl = rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('bad scheme');
    }
    const scMatch = parsed.pathname.match(/^\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]{5,30})/);
    if (scMatch) {
      canonicalUrl = `https://www.instagram.com/reel/${scMatch[1]}/`;
    } else {
      canonicalUrl = parsed.toString();
    }
  } catch {
    res.status(400).json({ ok: false, error: 'URL形式が不正です。' });
    return;
  }

  const now = Date.now();
  if (!forceRefresh) {
    const cached = igCommentsCache.get(canonicalUrl);
    if (cached && cached.expiresAt > now) {
      res.json({ ...cached.data, cached: true });
      return;
    }
  }

  try {
    const stdout = await runYtDlp(
      [
        '--dump-single-json',
        '--skip-download',
        '--no-warnings',
        '--write-comments',
        canonicalUrl,
      ],
      22000
    );
    const parsed = JSON.parse(stdout) as {
      comment_count?: number;
      comments?: Array<{
        id?: string | number;
        author?: string;
        author_id?: string | number;
        text?: string;
        timestamp?: number;
        like_count?: number;
        parent?: string | number;
      }>;
    };

    const rawComments = Array.isArray(parsed.comments) ? parsed.comments : [];
    const byId = new Map<string, IgCommentItem>();
    const topLevel: IgCommentItem[] = [];
    const orphanReplies: IgCommentItem[] = [];

    for (let i = 0; i < rawComments.length; i++) {
      const c = rawComments[i];
      const id = String(c.id || `c-${i}`);
      const parentRaw = c.parent !== undefined && c.parent !== null ? String(c.parent) : '';
      const parentId = parentRaw && parentRaw !== 'root' ? parentRaw : '';
      const item: IgCommentItem = {
        id,
        author: String(c.author || 'instagram_user'),
        authorId: String(c.author_id || ''),
        text: String(c.text || '').trim(),
        timestamp: typeof c.timestamp === 'number' && Number.isFinite(c.timestamp) ? c.timestamp : null,
        likeCount: typeof c.like_count === 'number' && Number.isFinite(c.like_count) ? c.like_count : 0,
        parentId,
        replies: [],
      };
      if (!item.text) continue;
      byId.set(id, item);
      if (!parentId) {
        topLevel.push(item);
      } else {
        orphanReplies.push(item);
      }
    }

    // Group threaded replies under their parent comment
    for (const reply of orphanReplies) {
      const parent = byId.get(reply.parentId);
      if (parent) {
        parent.replies.push(reply);
      } else {
        topLevel.push(reply);
      }
    }

    // Sort replies oldest-first inside each thread
    for (const c of topLevel) {
      if (c.replies.length > 1) {
        c.replies.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      }
    }

    const totalCount =
      typeof parsed.comment_count === 'number' && parsed.comment_count >= rawComments.length
        ? parsed.comment_count
        : rawComments.length;
    const replyCount = orphanReplies.length;
    const hasMoreRestricted = totalCount > rawComments.length;

    const note =
      rawComments.length === 0 && totalCount > 0
        ? 'この投稿はInstagram側の制限により、未ログイン状態ではコメント本文を取得できませんでした。'
        : hasMoreRestricted
          ? replyCount === 0
            ? `Instagram公開取得の上限により全${totalCount}件中${rawComments.length}件を表示しています（返信スレッドは未ログイン時非公開の場合があります）。`
            : `全${totalCount}件中${rawComments.length}件を表示しています。`
          : '';

    const payload: IgCommentsPayload = {
      ok: true,
      url: canonicalUrl,
      totalCount,
      fetchedCount: rawComments.length,
      comments: topLevel,
      note,
    };

    if (igCommentsCache.size > 150) {
      for (const [k, v] of igCommentsCache.entries()) {
        if (v.expiresAt <= now) igCommentsCache.delete(k);
      }
    }
    igCommentsCache.set(canonicalUrl, { data: payload, expiresAt: now + 5 * 60 * 1000 });
    res.json(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'コメント取得に失敗しました。';
    res.status(502).json({
      ok: false,
      error: msg.includes('timed out')
        ? 'コメント取得がタイムアウトしました。もう一度お試しください。'
        : 'コメントを取得できませんでした（非公開投稿または一時的な制限の可能性があります）。',
    });
  }
});

async function startServer() {
  const server = http.createServer(app);

  // Mount kaito-nico / IPTV / thumbnail routes from api-app.ts (after our /api/search, /api/extract, /api/proxy/*)
  try {
    const kaitoApiApp = createApiApp();
    app.use(kaitoApiApp);
  } catch (err) {
    console.error('[Server] Failed to mount kaito api-app backend:', err);
  }

  // Mount kaito-abema backend under /api/abema/*
  try {
    registerAbemaRoutes(app);
  } catch (err) {
    console.error('[Server] Failed to mount kaito-abema backend:', err);
  }

  // Mount kaito-downloader backend under /api/dl-yt/*
  try {
    registerDownloaderRoutes(app);
  } catch (err) {
    console.error('[Server] Failed to mount kaito-downloader backend:', err);
  }

  // Mount bilibili HLS Player backend under /api/bili/*
  try {
    registerBiliRoutes(app);
  } catch (err) {
    console.error('[Server] Failed to mount bilibili backend:', err);
  }

  // Mount LINE Web (@evex-dev/linejs) backend under /api/line/*
  try {
    registerLineRoutes(app);
  } catch (err) {
    console.error('[Server] Failed to mount LINE Web backend:', err);
  }

  // Mount kaito-os backend under /api/os/*, /s/:code, /l/:slug
  try {
    registerOsRoutes(app);
  } catch (err) {
    console.error('[Server] Failed to mount kaito-os backend:', err);
  }

  // Mount Scramjet proxy assets, SW shell, and /wisp/ router for non-GAS manga browsing
  try {
    registerScramjetRoutes(app, server);
  } catch (err) {
    console.error('[Server] Failed to mount Scramjet routes:', err);
  }

  // Mount kaito-music backend & WebSocket server
  try {
    await mountGmusicApp({
      existingApp: app,
      server,
      attachWs: true,
      skipStatic: true,
      skipHealth: true,
    });
  } catch (err) {
    console.error('[Server] Failed to mount kaito-music backend:', err);
  }

  // Serve kaito-music static assets explicitly from public/assets
  app.use('/assets', express.static(path.resolve(process.cwd(), 'public', 'assets')));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`海斗tube server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
