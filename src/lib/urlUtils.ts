import type { Platform } from '../types/media';

const YT_HOSTS = ['youtube.com', 'youtu.be', 'music.youtube.com'];
const IG_HOSTS = ['instagram.com', 'instagr.am'];

function matchesHost(hostname: string, list: string[]): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, '');
  return list.some((s) => h === s || h.endsWith(`.${s}`));
}

export function detectPlatformUrl(input: string): { platform: Platform; url: string } | null {
  const s = input.trim();
  if (!s) return null;
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.toLowerCase();
  // Require a dot in hostname unless explicit URL scheme
  if (!host.includes('.')) return null;

  if (matchesHost(host, YT_HOSTS)) {
    return { platform: 'youtube', url: parsed.href };
  }
  if (matchesHost(host, IG_HOSTS)) {
    return { platform: 'instagram', url: parsed.href };
  }
  return null;
}

export function extractYouTubeVideoId(input: string): string {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    const v = u.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    const m = u.pathname.match(/\/(shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
    if (m) return m[2];
    if (u.hostname.replace(/\.$/, '') === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) return id;
    }
  } catch {
    // not a URL
  }
  return '';
}

export function isSafeExternalUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getPlatformLabel(platform: Platform): string {
  if (platform === 'youtube') return 'YouTube';
  return 'Instagram';
}

export function parseDurationSeconds(duration?: string, durationSec?: number): number | null {
  if (typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0) {
    return Math.floor(durationSec);
  }
  const s = String(duration || '').trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  const parts = s.split(':').map((p) => Number(p.trim()));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export function isYouTubeShort(item: {
  platform: Platform;
  url: string;
  duration?: string;
  durationSec?: number;
  isLive?: boolean;
}): boolean {
  if (item.platform !== 'youtube' || item.isLive) return false;
  if (item.url.includes('/shorts/')) return true;
  const sec = parseDurationSeconds(item.duration, item.durationSec);
  return sec !== null && sec > 0 && sec <= 60;
}
