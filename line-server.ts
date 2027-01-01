import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import QRCode from 'qrcode';
import { Client } from '@evex-dev/linejs';
import { BaseClient } from '@evex-dev/linejs/base';
import { MemoryStorage } from '@evex-dev/linejs/storage';
import type { Storage } from '@evex-dev/linejs/storage';

type SupportedDevice = 'ANDROIDSECONDARY' | 'DESKTOPMAC' | 'DESKTOPWIN' | 'IOSIPAD';

const ALLOWED_DEVICES = new Set<SupportedDevice>([
  'ANDROIDSECONDARY',
  'DESKTOPMAC',
  'DESKTOPWIN',
  'IOSIPAD',
]);

const LOGIN_TTL_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 6 * 60 * 60 * 1000;
const QR_REUSE_WINDOW_MS = 12 * 1000;
const MAX_PENDING_LOGINS = 60;
const MAX_ACTIVE_SESSIONS = 30;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB decoded
const LINE_JS_VERSION = '3.6.14';

interface LineProfileSummary {
  mid: string;
  displayName: string;
  statusMessage: string;
  picturePath: string;
  pictureUrl: string;
}

interface CachedUser {
  mid: string;
  displayName: string;
  statusMessage: string;
  pictureUrl: string;
}

interface PendingLogin {
  id: string;
  mode: 'qr' | 'password';
  device: SupportedDevice;
  status: 'waiting_qr' | 'qr_ready' | 'pending' | 'pincode' | 'success' | 'error';
  createdAt: number;
  qrUrl?: string;
  qrDataUrl?: string;
  pincode?: string;
  sessionId?: string;
  profile?: LineProfileSummary;
  error?: string;
  errorCode?: string;
  expiresAt: number;
}

interface ActiveLineSession {
  id: string;
  client: Client;
  storage: MemoryStorage;
  device: SupportedDevice;
  profile: LineProfileSummary;
  userCache: Map<string, CachedUser>;
  friendsFetchedAt: number;
  ownedStickerPackages: Map<string, string>;
  squareMyMemberMids: Map<string, string>;
  squareMessageCache: Map<string, FormattedLineMessage[]>;
  cachedQrTicket?: { ticketUrl: string; qrDataUrl: string; generatedAt: number };
  expiresAt: number;
}

interface StickerPackageInfo {
  packageId: string;
  version: string;
  title: string;
  tabIconUrl: string;
  isDefault?: boolean;
  stickers: Array<{
    id: string;
    url: string;
    fallbackUrl: string;
  }>;
}

const DEFAULT_FREE_STICKER_PACKAGES: Array<{ id: string; version: string }> = [
  { id: '11537', version: '1' },
  { id: '11538', version: '1' },
  { id: '11539', version: '1' },
  { id: '11540', version: '1' },
];

const stickerProductCache = new Map<string, { data: StickerPackageInfo; expiresAt: number }>();
const STICKER_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

type ReactionKey = 'NICE' | 'LOVE' | 'FUN' | 'AMAZING' | 'SAD' | 'OMG';
const VALID_REACTIONS = new Set<string>(['NICE', 'LOVE', 'FUN', 'AMAZING', 'SAD', 'OMG']);

function normalizeReactionKey(val: unknown): ReactionKey | null {
  if (typeof val === 'string') {
    const upper = val.toUpperCase();
    if (VALID_REACTIONS.has(upper)) return upper as ReactionKey;
  }
  if (typeof val === 'number') {
    const map: Record<number, ReactionKey> = {
      2: 'NICE',
      3: 'LOVE',
      4: 'FUN',
      5: 'AMAZING',
      6: 'SAD',
      7: 'OMG',
    };
    return map[val] || null;
  }
  return null;
}

interface FormattedLineMessage {
  id: string;
  from: string;
  senderName?: string;
  senderPictureUrl?: string;
  text: string;
  contentType: string;
  kind: 'text' | 'image' | 'video' | 'audio' | 'file' | 'sticker' | 'location' | 'call' | 'system' | 'encrypted';
  createdTime: number;
  isMyMessage: boolean;
  readCount?: number;
  relatedMessageId?: string;
  replyPreview?: {
    id: string;
    senderName?: string;
    text: string;
  };
  reactions?: Array<{ type: ReactionKey; count: number }>;
  myReaction?: ReactionKey;
  stickerId?: string;
  stickerPackageId?: string;
  stickerVersion?: string;
  stickerUrl?: string;
  stickerFallbackUrl?: string;
  mediaUrl?: string;
  downloadUrl?: string;
  fileName?: string;
  fileSize?: number;
  sticons?: Array<{
    start: number;
    end: number;
    url: string;
    fallbackUrl: string;
    alt: string;
  }>;
}

function parseSticonsFromMetadata(
  meta: Record<string, unknown>,
  text: string,
): FormattedLineMessage['sticons'] {
  if (!text || typeof meta.REPLACE !== 'string' || !meta.REPLACE.trim()) return undefined;
  try {
    const parsed = JSON.parse(meta.REPLACE) as {
      sticon?: { resources?: Array<Record<string, unknown>> };
    };
    const resources = parsed?.sticon?.resources;
    if (!Array.isArray(resources) || resources.length === 0) return undefined;

    const out: NonNullable<FormattedLineMessage['sticons']> = [];
    for (const r of resources) {
      const start = Number(r?.S);
      const end = Number(r?.E);
      const productId = String(r?.productId || '').trim();
      const sticonId = String(r?.sticonId || '').trim();
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end <= start ||
        end > text.length
      ) {
        continue;
      }
      if (!/^[A-Za-z0-9]{12,48}$/.test(productId) || !/^\d{1,6}$/.test(sticonId)) {
        continue;
      }
      const paddedId = sticonId.length < 3 ? sticonId.padStart(3, '0') : sticonId;
      out.push({
        start,
        end,
        url: `https://stickershop.line-scdn.net/sticonshop/v1/sticon/${productId}/android/${paddedId}.png`,
        fallbackUrl: `https://stickershop.line-scdn.net/sticonshop/v1/sticon/${productId}/iPhone/${paddedId}.png`,
        alt: text.slice(start, end),
      });
    }
    if (out.length === 0) return undefined;
    out.sort((a, b) => a.start - b.start);
    return out;
  } catch {
    return undefined;
  }
}

const pendingLogins = new Map<string, PendingLogin>();
const activeSessions = new Map<string, ActiveLineSession>();

function pruneMaps(): void {
  const now = Date.now();
  for (const [k, v] of pendingLogins) {
    if (v.expiresAt < now) pendingLogins.delete(k);
  }
  while (pendingLogins.size > MAX_PENDING_LOGINS) {
    const first = pendingLogins.keys().next().value;
    if (!first) break;
    pendingLogins.delete(first);
  }
  for (const [k, v] of activeSessions) {
    if (v.expiresAt < now) activeSessions.delete(k);
  }
  while (activeSessions.size > MAX_ACTIVE_SESSIONS) {
    const first = activeSessions.keys().next().value;
    if (!first) break;
    activeSessions.delete(first);
  }
}

function parseDevice(raw: unknown): SupportedDevice {
  const s = String(raw || 'ANDROIDSECONDARY').trim().toUpperCase();
  if (ALLOWED_DEVICES.has(s as SupportedDevice)) {
    return s as SupportedDevice;
  }
  return 'ANDROIDSECONDARY';
}

function newOpaqueId(): string {
  return crypto.randomBytes(24).toString('base64url');
}

function generateSixDigitPin(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function makeAvatarProxyUrl(picturePath: unknown): string {
  const p = String(picturePath || '').trim();
  if (!p || !p.startsWith('/') || p.includes('..') || !/^\/[A-Za-z0-9_./-]+$/.test(p)) {
    return '';
  }
  return `/api/line/avatar?path=${encodeURIComponent(p)}`;
}

function makeObsAvatarProxyUrl(obsHash: unknown): string {
  const h = String(obsHash || '').trim();
  if (!h || !/^[A-Za-z0-9_-]{8,140}$/.test(h)) return '';
  return `/api/line/obs-avatar?hash=${encodeURIComponent(h)}`;
}

function makeMediaProxyUrl(
  sessionId: string,
  messageId: string,
  preview = false,
  kind?: 'image' | 'video' | 'audio' | 'file',
  square = false,
): string {
  if (!/^\d{4,32}$/.test(messageId)) return '';
  const qs = new URLSearchParams({ session: sessionId, id: messageId });
  if (preview) qs.set('preview', '1');
  if (kind) qs.set('kind', kind);
  if (square) qs.set('square', '1');
  return `/api/line/media?${qs.toString()}`;
}

function isSquareMid(mid: string): boolean {
  return Boolean(mid && (mid.startsWith('m') || mid.startsWith('t')));
}

async function fetchStickerProductMeta(
  packageId: string,
  versionHint = '1',
): Promise<StickerPackageInfo | null> {
  const pkgId = String(packageId || '').trim();
  if (!/^\d{1,16}$/.test(pkgId)) return null;
  const ver = /^\d{1,8}$/.test(String(versionHint || '').trim())
    ? String(versionHint).trim()
    : '1';

  const cacheKey = `${pkgId}:${ver}`;
  const cached = stickerProductCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const versionsToTry = ver === '1' ? ['1'] : [ver, '1'];
  for (const v of versionsToTry) {
    try {
      const url = `https://stickershop.line-scdn.net/products/0/0/${v}/${pkgId}/android/productInfo.meta`;
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        packageId?: number | string;
        version?: number | string;
        title?: Record<string, string>;
        stickers?: Array<{ id?: number | string }>;
      };
      const rawStickers = Array.isArray(json.stickers) ? json.stickers : [];
      if (rawStickers.length === 0) continue;

      const stickers = rawStickers
        .map((s) => String(s?.id || '').trim())
        .filter((id) => /^\d{1,16}$/.test(id))
        .slice(0, 60)
        .map((id) => ({
          id,
          url: `https://stickershop.line-scdn.net/stickershop/v1/sticker/${id}/android/sticker.png`,
          fallbackUrl: `https://stickershop.line-scdn.net/stickershop/v1/sticker/${id}/iPhone/sticker@2x.png`,
        }));
      if (stickers.length === 0) continue;

      const resolvedVer = String(json.version || v);
      const info: StickerPackageInfo = {
        packageId: pkgId,
        version: resolvedVer,
        title: String(json.title?.ja || json.title?.en || `パック ${pkgId}`),
        tabIconUrl: `https://stickershop.line-scdn.net/products/0/0/${resolvedVer}/${pkgId}/android/tab_on.png`,
        stickers,
      };
      stickerProductCache.set(cacheKey, { data: info, expiresAt: Date.now() + STICKER_CACHE_TTL_MS });
      return info;
    } catch {
      // try next version
    }
  }
  return null;
}

function collectPackageRefsFromShopResult(
  raw: unknown,
  out: Map<string, string>,
): void {
  if (!raw || typeof raw !== 'object') return;
  const visited = new Set<object>();
  const walk = (node: unknown, depth: number) => {
    if (!node || typeof node !== 'object' || depth > 5) return;
    if (visited.has(node as object)) return;
    visited.add(node as object);

    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }

    const rec = node as Record<string, unknown>;
    const id = String(rec.id || rec.productId || rec[1] || '').trim();
    const ver = String(rec.latestVersion || rec.version || rec[10] || rec[12] || '1').trim();
    const type = String(rec.type || '').toUpperCase();
    // Sticker shop product IDs are purely numeric; skip theme/sticon hex IDs
    if (/^\d{1,16}$/.test(id) && (!type || type === 'STICKER' || type === '1')) {
      if (rec.productDetail || rec.owned === true || rec.latestVersion !== undefined || rec.stickers !== undefined || type === 'STICKER') {
        if (!out.has(id)) out.set(id, /^\d{1,8}$/.test(ver) ? ver : '1');
      }
    }

    for (const val of Object.values(rec)) {
      if (val && typeof val === 'object') walk(val, depth + 1);
    }
  };
  walk(raw, 0);
}

function sniffMediaMime(buf: Buffer, fallback: string, hintKind?: string): string {
  if (buf.length >= 12) {
    // JPEG
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    // PNG
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
    // GIF
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return 'image/gif';
    // WebP
    if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    // MP4 / MOV / M4A (ftyp box)
    if (buf.toString('ascii', 4, 8) === 'ftyp') {
      const brand = buf.toString('ascii', 8, 12).toLowerCase();
      if (brand.includes('m4a') || hintKind === 'audio') return 'audio/mp4';
      return 'video/mp4';
    }
    // WebM / MKV
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
      return hintKind === 'audio' ? 'audio/webm' : 'video/webm';
    }
  }
  if (fallback && fallback !== 'application/octet-stream') return fallback;
  if (hintKind === 'video') return 'video/mp4';
  if (hintKind === 'image') return 'image/jpeg';
  if (hintKind === 'audio') return 'audio/mp4';
  return fallback || 'application/octet-stream';
}

function safeBigInt(val: unknown): bigint | null {
  try {
    if (typeof val === 'bigint') return val;
    if (typeof val === 'number' && Number.isFinite(val)) return BigInt(Math.trunc(val));
    if (typeof val === 'string' && /^\d+$/.test(val.trim())) return BigInt(val.trim());
    if (val && typeof val === 'object' && 'toString' in val) {
      const s = String((val as { toString: () => string }).toString()).trim();
      if (/^\d+$/.test(s)) return BigInt(s);
    }
  } catch {
    return null;
  }
  return null;
}

function extractErrorCode(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('EXCESSIVE_ACCESS')) return 'EXCESSIVE_ACCESS';
  if (raw.includes('INVALID_MID')) return 'INVALID_MID';
  if (raw.includes('AUTHENTICATION_FAILED')) return 'AUTHENTICATION_FAILED';
  if (raw.includes('E2EEKeyMismatch')) return 'E2EE_KEY_MISMATCH';
  if (raw.includes('status=404') && raw.includes('getProfile')) return 'GET_PROFILE_404';
  return '';
}

function formatLineError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'エラーが発生しました');
  if (raw.includes('EXCESSIVE_ACCESS')) {
    return 'LINE側で一時的にアクセス制限（EXCESSIVE_ACCESS）がかかりました。1〜2分ほど待ってからQRコードを更新するか、「メールアドレス」または「セッション復元」からログインしてください。';
  }
  if (raw.includes('INVALID_IDENTITY_CREDENTIAL') || raw.includes('AUTHENTICATION_FAILED')) {
    return 'メールアドレスまたはパスワードが正しくないか、LINE側で認証が拒否されました。';
  }
  if (raw.includes('E2EEKeyMismatch')) {
    return 'E2EE暗号鍵の検証に失敗しました。QRコードを更新して再ログインしてください。';
  }
  if (raw.includes('status=404') && raw.includes('getProfile')) {
    return 'プロフィール取得が一時的に失敗しました（getProfile 404）。接続デバイス枠を変更して再試行してください。';
  }
  if (raw.includes('RegExpUnmatch') && raw.includes('invalid email')) {
    return '有効なメールアドレスを入力してください。';
  }
  if (raw.includes('RegExpUnmatch') && raw.includes('invalid password')) {
    return 'パスワードの形式が正しくありません。';
  }
  if (raw.length > 260) return raw.slice(0, 260) + '...';
  return raw;
}

function isValidMid(mid: string): boolean {
  return Boolean(mid && mid.length <= 64 && /^[ucrmt][0-9a-f]{16,40}$/i.test(mid));
}

function isValidMessageId(id: string): boolean {
  return Boolean(id && /^\d{4,32}$/.test(id));
}

function sanitizeFileName(raw: string, fallback = 'file.bin'): string {
  const cleaned = String(raw || '')
    .replace(/[\r\n\0/\\:*?"<>|]+/g, '_')
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

function extractBigIntNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'bigint') return Number(val);
  if (typeof val === 'string') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  if (val && typeof val === 'object') {
    if ('toNumber' in val) {
      try {
        const n = (val as { toNumber: () => number }).toNumber();
        if (Number.isFinite(n)) return n;
      } catch {
        return 0;
      }
    }
    if ('low' in val && 'high' in val) {
      const rec = val as { low?: unknown; high?: unknown; unsigned?: unknown };
      const low = Number(rec.low);
      const high = Number(rec.high);
      if (Number.isFinite(low) && Number.isFinite(high)) {
        try {
          const lo = BigInt(low >>> 0);
          const hi = BigInt(rec.unsigned ? high >>> 0 : high | 0);
          const combined = (hi << 32n) | lo;
          const n = Number(combined);
          if (Number.isFinite(n)) return n;
        } catch {
          return Number.isFinite(low) ? low : 0;
        }
      }
    }
  }
  return 0;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function nonEmptyString(val: unknown): string {
  return typeof val === 'string' && val.trim() ? val.trim() : '';
}

function extractContactFields(rawInput: unknown, fallbackMid = ''): CachedUser {
  const raw = asRecord(rawInput) || {};
  const candidates: Array<Record<string, unknown>> = [raw];

  const nestedKeys = [
    'contact',
    'userProfile',
    'targetProfile',
    'friendProfile',
    'profile',
    'user',
    'entry',
    'value',
  ];
  for (const key of nestedKeys) {
    const sub = asRecord(raw[key]);
    if (sub) {
      candidates.push(sub);
      const deeper = asRecord(sub.contact) || asRecord(sub.profile) || asRecord(sub.userProfile);
      if (deeper) candidates.push(deeper);
    }
  }

  let mid = fallbackMid;
  for (const c of candidates) {
    const m = nonEmptyString(c.mid) || nonEmptyString(c.targetUserMid) || nonEmptyString(c[1]);
    if (m && isValidMid(m)) {
      mid = m;
      break;
    }
  }

  let displayName = '';
  for (const c of candidates) {
    const found =
      nonEmptyString(c.displayNameOverridden) ||
      nonEmptyString(c.customName) ||
      nonEmptyString(c.displayName) ||
      nonEmptyString(c.name) ||
      nonEmptyString(c[20]) ||
      nonEmptyString(c[10]);
    if (found && found !== mid) {
      displayName = found;
      break;
    }
  }

  let picturePath = '';
  for (const c of candidates) {
    const found =
      nonEmptyString(c.picturePath) ||
      nonEmptyString(c[33]) ||
      nonEmptyString(c[11]);
    if (found && found.startsWith('/')) {
      picturePath = found;
      break;
    }
  }

  let statusMessage = '';
  for (const c of candidates) {
    const found = nonEmptyString(c.statusMessage) || nonEmptyString(c[24]);
    if (found) {
      statusMessage = found;
      break;
    }
  }

  return {
    mid,
    displayName: displayName || (mid ? '' : 'ユーザー'),
    statusMessage,
    pictureUrl: makeAvatarProxyUrl(picturePath),
  };
}

async function fetchProfileSummary(client: Client): Promise<LineProfileSummary> {
  const raw = await client.getMyProfile();
  const rec = asRecord(raw) || {};
  const picturePath = String(rec.picturePath || rec[33] || '');
  return {
    mid: String(rec.mid || rec[1] || ''),
    displayName: String(rec.displayName || rec[20] || 'LINE ユーザー'),
    statusMessage: String(rec.statusMessage || rec[24] || ''),
    picturePath,
    pictureUrl: makeAvatarProxyUrl(picturePath),
  };
}

async function ensureSessionProfile(sess: ActiveLineSession): Promise<void> {
  if (sess.profile.mid) {
    if (!sess.client.base.profile?.mid) {
      try {
        const p = await sess.client.base.talk.getProfile();
        if (p) sess.client.base.profile = p;
      } catch {
        // leave cached profile as-is
      }
    }
    return;
  }
  try {
    const next = await fetchProfileSummary(sess.client);
    if (next.mid) {
      sess.profile = next;
    }
  } catch {
    // getProfile may transiently 404 on some accounts/devices
  }
}

async function storeAuthenticatedSession(
  client: Client,
  storage: MemoryStorage,
  device: SupportedDevice,
): Promise<{ sessionId: string; profile: LineProfileSummary }> {
  pruneMaps();
  let profile: LineProfileSummary = {
    mid: '',
    displayName: 'LINE ユーザー',
    statusMessage: '',
    picturePath: '',
    pictureUrl: '',
  };
  try {
    profile = await fetchProfileSummary(client);
  } catch {
    // Do not fail authentication if getProfile returns 404 transiently
  }
  const sessionId = newOpaqueId();
  const userCache = new Map<string, CachedUser>();
  if (profile.mid) {
    userCache.set(profile.mid, {
      mid: profile.mid,
      displayName: profile.displayName,
      statusMessage: profile.statusMessage,
      pictureUrl: profile.pictureUrl,
    });
  }
  activeSessions.set(sessionId, {
    id: sessionId,
    client,
    storage,
    device,
    profile,
    userCache,
    friendsFetchedAt: 0,
    ownedStickerPackages: new Map<string, string>(),
    squareMyMemberMids: new Map<string, string>(),
    squareMessageCache: new Map<string, FormattedLineMessage[]>(),
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return { sessionId, profile };
}

function getSessionFromReq(req: Request, allowQuery = false): ActiveLineSession | null {
  pruneMaps();
  const headerId = String(req.headers['x-line-session'] || '').trim();
  const queryId = allowQuery ? String(req.query.session || '').trim() : '';
  const sessionId = headerId || queryId;
  if (!sessionId || sessionId.length > 100 || !/^[A-Za-z0-9_-]+$/.test(sessionId)) {
    return null;
  }
  const sess = activeSessions.get(sessionId);
  if (!sess) return null;
  sess.expiresAt = Date.now() + SESSION_TTL_MS;
  return sess;
}

async function hydrateContactsByMids(sess: ActiveLineSession, mids: string[]): Promise<void> {
  const unique = [...new Set(mids.filter((m) => isValidMid(m) && m.startsWith('u')))];
  if (unique.length === 0) return;

  const batchSize = 80;
  for (let i = 0; i < unique.length; i += batchSize) {
    const batch = unique.slice(i, i + batchSize);
    const remaining = new Set(batch);

    // 1) Try talk.getContactsV2 (returns named contact objects reliably)
    try {
      const res2 = await sess.client.base.talk.getContactsV2({ mids: batch });
      const contactsObj = asRecord(res2?.contacts);
      if (contactsObj) {
        for (const [mid, entry] of Object.entries(contactsObj)) {
          const parsed = extractContactFields(entry, mid);
          if (parsed.displayName) {
            sess.userCache.set(mid, {
              mid,
              displayName: parsed.displayName,
              statusMessage: parsed.statusMessage,
              pictureUrl: parsed.pictureUrl || sess.userCache.get(mid)?.pictureUrl || '',
            });
            remaining.delete(mid);
          }
        }
      }
    } catch {
      // continue to getContacts fallback
    }

    // 2) Try talk.getContacts (rename_thrift("Contact", e)) for any still unresolved
    if (remaining.size > 0) {
      try {
        const list = await sess.client.base.talk.getContacts({ mids: [...remaining] });
        if (Array.isArray(list)) {
          for (const item of list) {
            const parsed = extractContactFields(item);
            if (parsed.mid && parsed.displayName) {
              sess.userCache.set(parsed.mid, {
                mid: parsed.mid,
                displayName: parsed.displayName,
                statusMessage: parsed.statusMessage,
                pictureUrl: parsed.pictureUrl || sess.userCache.get(parsed.mid)?.pictureUrl || '',
              });
              remaining.delete(parsed.mid);
            }
          }
        }
      } catch {
        // continue to getTargetProfiles fallback
      }
    }

    // 3) Try relation.getTargetProfiles for any still unresolved (e.g. non-friend group members)
    if (remaining.size > 0) {
      try {
        const relRes = await sess.client.base.relation.getTargetProfiles({
          request: {
            targetUsers: [...remaining].map((m) => ({ targetUserMid: m })),
          },
        });
        const relRec = asRecord(relRes);
        const responses = Array.isArray(relRec?.responses)
          ? (relRec.responses as unknown[])
          : [];
        for (const item of responses) {
          const parsed = extractContactFields(item);
          if (parsed.mid && parsed.displayName) {
            sess.userCache.set(parsed.mid, {
              mid: parsed.mid,
              displayName: parsed.displayName,
              statusMessage: parsed.statusMessage,
              pictureUrl: parsed.pictureUrl || sess.userCache.get(parsed.mid)?.pictureUrl || '',
            });
            remaining.delete(parsed.mid);
          }
        }
      } catch {
        // ignore
      }
    }
  }
}

async function fetchAndCacheFriends(sess: ActiveLineSession, force = false): Promise<CachedUser[]> {
  const now = Date.now();
  if (!force && sess.friendsFetchedAt && now - sess.friendsFetchedAt < 45_000 && sess.userCache.size > 1) {
    const cached: CachedUser[] = [];
    for (const u of sess.userCache.values()) {
      if (u.mid !== sess.profile.mid && u.mid.startsWith('u') && u.displayName) {
        cached.push(u);
      }
    }
    if (cached.length > 0) {
      return cached.sort((a, b) => a.displayName.localeCompare(b.displayName, 'ja'));
    }
  }

  let friendMids: string[] = [];
  const unresolvedMids: string[] = [];

  try {
    const users = await sess.client.fetchUsers();
    for (const u of users) {
      const rawRec = asRecord(u.raw);
      const mid = String(u.mid || rawRec?.targetUserMid || '');
      if (!mid) continue;
      friendMids.push(mid);
      const parsed = extractContactFields(u.raw, mid);
      if (parsed.displayName) {
        sess.userCache.set(mid, {
          mid,
          displayName: parsed.displayName,
          statusMessage: parsed.statusMessage,
          pictureUrl: parsed.pictureUrl,
        });
      } else {
        unresolvedMids.push(mid);
      }
    }
  } catch {
    // Fallback to fetching friend IDs directly if fetchUsers fails
    try {
      const idsRes = await sess.client.base.relation.getUserFriendIds({
        request: { blockStatus: 'ALL' },
      });
      if (Array.isArray(idsRes?.userFriendMids)) {
        friendMids = idsRes.userFriendMids.map((m) => String(m)).filter(Boolean);
        unresolvedMids.push(...friendMids);
      }
    } catch {
      // ignore
    }
  }

  if (unresolvedMids.length > 0) {
    await hydrateContactsByMids(sess, unresolvedMids);
  }

  sess.friendsFetchedAt = now;

  const uniqueMids = [...new Set(friendMids)];
  const friends = uniqueMids
    .map((mid) => {
      const cached = sess.userCache.get(mid);
      return {
        mid,
        displayName: cached?.displayName || mid.slice(0, 8),
        statusMessage: cached?.statusMessage || '',
        pictureUrl: cached?.pictureUrl || '',
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'ja'));

  return friends;
}

function normalizeContentType(rawType: unknown): string {
  const s = String(rawType ?? '').trim().toUpperCase();
  const map: Record<string, string> = {
    '0': 'NONE',
    '1': 'IMAGE',
    '2': 'VIDEO',
    '3': 'AUDIO',
    '4': 'HTML',
    '5': 'PDF',
    '6': 'CALL',
    '7': 'STICKER',
    '8': 'PRESENCE',
    '9': 'GIFT',
    '10': 'GROUPBOARD',
    '11': 'APPLINK',
    '12': 'LINK',
    '13': 'CONTACT',
    '14': 'FILE',
    '15': 'LOCATION',
    '16': 'POSTNOTIFICATION',
    '17': 'RICH',
    '18': 'CHATEVENT',
    '19': 'MUSIC',
    '20': 'PAYMENT',
    '21': 'EXTIMAGE',
    '22': 'FLEX',
  };
  return map[s] || s || 'NONE';
}

function formatChatEventText(meta: Record<string, unknown>, rawText: string): string {
  const locKey = String(meta.LOC_KEY || '');
  if (locKey === 'C_MI' || locKey === 'C_JI') return 'メンバーが参加しました';
  if (locKey === 'C_ML' || locKey === 'C_LO') return 'メンバーが退出しました';
  if (locKey === 'C_RN') return 'グループ名が変更されました';
  if (locKey === 'C_IC') return 'グループアイコンが変更されました';
  if (rawText && rawText !== 'CHATEVENT') return rawText;
  return 'トークイベント';
}

async function decryptAndFormatMessage(
  sess: ActiveLineSession,
  rawMsg: Record<string, unknown>,
  skipSystemNoise: boolean,
  options?: { isSquare?: boolean; overrideSenderName?: string; overrideIsMy?: boolean },
): Promise<FormattedLineMessage | null> {
  let msg = rawMsg;
  const meta0 = asRecord(msg.contentMetadata) || {};
  const chunks = Array.isArray(msg.chunks) ? msg.chunks : [];
  const hasE2EE = !options?.isSquare && Boolean(meta0.e2eeVersion || chunks.length > 0);
  let decryptFailed = false;

  if (hasE2EE) {
    try {
      const decrypted = await sess.client.base.e2ee.decryptE2EEMessage(
        msg as unknown as Parameters<typeof sess.client.base.e2ee.decryptE2EEMessage>[0],
      );
      if (decrypted && typeof decrypted === 'object') {
        msg = decrypted as unknown as Record<string, unknown>;
      }
    } catch {
      decryptFailed = true;
    }
  }

  const meta = asRecord(msg.contentMetadata) || {};
  const ct = normalizeContentType(msg.contentType);
  const rawText = typeof msg.text === 'string' ? msg.text : '';
  const id = String(msg.id || '');
  const from = String(msg.from || '');
  const createdTime = extractBigIntNumber(msg.createdTime);
  const isMyMessage =
    options?.overrideIsMy !== undefined
      ? options.overrideIsMy
      : Boolean(sess.profile.mid && from === sess.profile.mid);
  const isSq = Boolean(options?.isSquare);

  // Skip raw POSTNOTIFICATION and PRESENCE noise from talk timeline
  if (
    ct === 'PRESENCE' ||
    ((ct === 'POSTNOTIFICATION' || (rawText.trim() === 'POSTNOTIFICATION' && ct !== 'NONE')) && skipSystemNoise)
  ) {
    return null;
  }

  const sender = from ? sess.userCache.get(from) : undefined;
  const sticons = parseSticonsFromMetadata(meta, rawText);
  const relatedIdRaw = msg.relatedMessageId ? String(msg.relatedMessageId).trim() : '';
  const relatedMessageId = isValidMessageId(relatedIdRaw) ? relatedIdRaw : undefined;

  // Parse Talk reactions (msg.reactions array) if present
  const reactionCounts = new Map<ReactionKey, number>();
  let myReaction: ReactionKey | undefined;
  if (!isSq && Array.isArray(msg.reactions)) {
    for (const rRaw of msg.reactions) {
      const r = asRecord(rRaw);
      if (!r) continue;
      const rType = asRecord(r.reactionType);
      const key = normalizeReactionKey(rType?.predefinedReactionType ?? r.reactionType);
      if (!key) continue;
      reactionCounts.set(key, (reactionCounts.get(key) || 0) + 1);
      const fromMid = String(r.fromMid || '');
      if (sess.profile.mid && fromMid === sess.profile.mid) {
        myReaction = key;
      }
    }
  }
  const reactions =
    reactionCounts.size > 0
      ? [...reactionCounts.entries()].map(([type, count]) => ({ type, count }))
      : undefined;

  const base: FormattedLineMessage = {
    id,
    from,
    senderName: options?.overrideSenderName || sender?.displayName || undefined,
    senderPictureUrl: sender?.pictureUrl || undefined,
    text: rawText,
    contentType: ct,
    kind: 'text',
    createdTime,
    isMyMessage,
    ...(relatedMessageId ? { relatedMessageId } : {}),
    ...(reactions ? { reactions } : {}),
    ...(myReaction ? { myReaction } : {}),
    ...(sticons ? { sticons } : {}),
  };

  if (ct === 'POSTNOTIFICATION') {
    const label = String(meta.ALBUM_NAME || meta.postText || meta.ALT_TEXT || '');
    return { ...base, kind: 'system', text: label ? `ノート・投稿: ${label}` : '[ノート・投稿通知]' };
  }
  if (ct === 'CHATEVENT') {
    return { ...base, kind: 'system', text: formatChatEventText(meta, rawText) };
  }
  if (ct === 'CALL') {
    const durMs = Number(meta.DURATION || 0);
    const durText =
      durMs > 0
        ? ` (${Math.floor(durMs / 60000)}:${String(Math.floor((durMs % 60000) / 1000)).padStart(2, '0')})`
        : '';
    return { ...base, kind: 'call', text: meta.RESULT === 'REJECTED' || meta.RESULT === 'CANCELED' ? '不在着信' : `通話${durText}` };
  }

  const stkId = String(meta.STKID || '').trim();
  const stkPkgId = String(meta.STKPKGID || '').trim();
  const stkVer = String(meta.STKVER || '1').trim();
  if (ct === 'STICKER' || (ct === 'NONE' && !rawText && /^\d{1,16}$/.test(stkId))) {
    // Remember sticker packages the user actually owns/sends
    if (isMyMessage && /^\d{1,16}$/.test(stkPkgId) && !sess.ownedStickerPackages.has(stkPkgId)) {
      sess.ownedStickerPackages.set(stkPkgId, /^\d{1,8}$/.test(stkVer) ? stkVer : '1');
    }
    const stickerUrl = /^\d{1,16}$/.test(stkId)
      ? `https://stickershop.line-scdn.net/stickershop/v1/sticker/${stkId}/android/sticker.png`
      : undefined;
    const stickerFallbackUrl = /^\d{1,16}$/.test(stkId)
      ? `https://stickershop.line-scdn.net/stickershop/v1/sticker/${stkId}/iPhone/sticker@2x.png`
      : undefined;
    return {
      ...base,
      kind: 'sticker',
      text: rawText || '[スタンプ]',
      stickerId: /^\d{1,16}$/.test(stkId) ? stkId : undefined,
      stickerPackageId: /^\d{1,16}$/.test(stkPkgId) ? stkPkgId : undefined,
      stickerVersion: /^\d{1,8}$/.test(stkVer) ? stkVer : '1',
      stickerUrl,
      stickerFallbackUrl,
    };
  }
  if (ct === 'IMAGE' || ct === 'EXTIMAGE') {
    const mediaUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, true, 'image', isSq) : undefined;
    const downloadUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, false, 'image', isSq) : undefined;
    return { ...base, kind: 'image', text: rawText || '[画像]', mediaUrl, downloadUrl };
  }
  if (ct === 'VIDEO') {
    const mediaUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, true, 'image', isSq) : undefined;
    const downloadUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, false, 'video', isSq) : undefined;
    return { ...base, kind: 'video', text: rawText || '[動画]', mediaUrl, downloadUrl };
  }
  if (ct === 'AUDIO') {
    const downloadUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, false, 'audio', isSq) : undefined;
    return { ...base, kind: 'audio', text: rawText || '[音声メッセージ]', downloadUrl };
  }
  if (ct === 'FILE' || ct === 'PDF') {
    const fileName = sanitizeFileName(String(meta.FILE_NAME || meta.name || ''), ct === 'PDF' ? 'document.pdf' : '添付ファイル');
    const fileSize = Number(meta.FILE_SIZE || meta.size || 0) || undefined;
    const downloadUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, false, 'file', isSq) : undefined;
    return {
      ...base,
      kind: 'file',
      text: fileName,
      fileName,
      fileSize,
      downloadUrl,
    };
  }
  if (ct === 'LOCATION') {
    const loc = asRecord(msg.location);
    const title = String(loc?.title || loc?.address || rawText || '[位置情報]');
    return { ...base, kind: 'location', text: title };
  }
  if (ct === 'CONTACT') {
    return { ...base, kind: 'text', text: String(meta.displayName || rawText || '[連絡先]') };
  }
  if (ct === 'GROUPBOARD') {
    const detail = String(meta.TEXT || meta.ALT_TEXT || meta.ALBUM_NAME || rawText || '');
    return { ...base, kind: 'text', text: detail || '[ノート・アルバム]' };
  }
  if (ct === 'MUSIC') {
    const title = [meta.TEXT || meta.TITLE, meta.SUB_TEXT || meta.ARTIST].filter(Boolean).join(' - ');
    return { ...base, kind: 'text', text: title ? `♪ ${title}` : rawText || '[音楽]' };
  }
  if (ct === 'GIFT') {
    return { ...base, kind: 'text', text: String(meta.ALT_TEXT || meta.DISPLAY_NAME || rawText || '[ギフト]') };
  }
  if (ct === 'PAYMENT') {
    return { ...base, kind: 'text', text: String(meta.ALT_TEXT || rawText || '[送金・決済]') };
  }
  if (ct === 'LINK' || ct === 'FLEX' || ct === 'RICH' || ct === 'APPLINK' || ct === 'HTML') {
    const alt = String(
      meta.ALT_TEXT ||
        meta.altText ||
        meta.TITLE ||
        meta.LINK_TEXT ||
        meta.PREVIEW_URL ||
        rawText ||
        '',
    );
    return { ...base, kind: 'text', text: alt || '[リッチメッセージ]' };
  }

  if (rawText) {
    return { ...base, kind: 'text', text: rawText };
  }
  if (hasE2EE || decryptFailed) {
    return {
      ...base,
      kind: 'encrypted',
      text: '暗号化メッセージ（E2EE鍵未同期）',
    };
  }
  const metaFallback = String(
    meta.ALT_TEXT || meta.altText || meta.PREVIEW_URL || meta.FILE_NAME || meta.displayName || '',
  ).trim();
  if (metaFallback) {
    return { ...base, kind: 'text', text: metaFallback };
  }
  if (meta.REPLACE || meta.STICON_OWNERSHIP) {
    return { ...base, kind: 'text', text: '[絵文字]' };
  }
  if (meta.UNSENT || meta.MESSAGE_RELATION_TYPE === 'UNSENT') {
    return { ...base, kind: 'system', text: 'メッセージの送信を取り消しました' };
  }
  return { ...base, kind: 'system', text: `[${ct === 'NONE' ? '表示できないメッセージ' : ct}]` };
}

async function getMessagePreviewFromRaw(sess: ActiveLineSession, rawMsg: Record<string, unknown>): Promise<string> {
  const formatted = await decryptAndFormatMessage(sess, rawMsg, false);
  if (!formatted) return '';
  if (formatted.kind === 'file' && formatted.fileName) return `[ファイル] ${formatted.fileName}`;
  if (formatted.kind === 'encrypted') return '[暗号化メッセージ]';
  return formatted.text;
}

async function serializeStorage(storage: MemoryStorage): Promise<Record<string, Storage>> {
  try {
    const all = await storage.getAll();
    if (all && typeof all === 'object') {
      return all as unknown as Record<string, Storage>;
    }
  } catch {
    // ignore serialization error
  }
  return {};
}

export function registerLineRoutes(app: Express): void {
  app.get('/api/line/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      version: LINE_JS_VERSION,
      devices: [
        { id: 'ANDROIDSECONDARY', label: 'Android サブ端末枠 (推奨・スマホ/PC併用可)' },
        { id: 'DESKTOPMAC', label: 'Mac デスクトップ版 LINE' },
        { id: 'DESKTOPWIN', label: 'Windows デスクトップ版 LINE' },
        { id: 'IOSIPAD', label: 'iPad サブ端末枠 LINE' },
      ],
    });
  });

  // Start QR Code (SQR2) login with short reuse window to avoid EXCESSIVE_ACCESS
  app.post('/api/line/login/qr/start', (req: Request, res: Response) => {
    pruneMaps();
    const device = parseDevice(req.body?.device);
    const force = Boolean(req.body?.force);
    const now = Date.now();

    if (!force) {
      for (const existing of pendingLogins.values()) {
        if (
          existing.mode === 'qr' &&
          existing.device === device &&
          (existing.status === 'waiting_qr' || existing.status === 'qr_ready') &&
          now - existing.createdAt < QR_REUSE_WINDOW_MS &&
          existing.expiresAt > now + 30_000
        ) {
          res.json({
            loginId: existing.id,
            device: existing.device,
            status: existing.status,
            expiresAt: existing.expiresAt,
            reused: true,
          });
          return;
        }
      }
    }

    const loginId = newOpaqueId();
    const entry: PendingLogin = {
      id: loginId,
      mode: 'qr',
      device,
      status: 'waiting_qr',
      createdAt: now,
      expiresAt: now + LOGIN_TTL_MS,
    };
    pendingLogins.set(loginId, entry);

    const storage = new MemoryStorage();
    const base = new BaseClient({ device, storage });
    let issuedToken = '';

    base.on('qrcall', (url: string) => {
      const current = pendingLogins.get(loginId);
      if (!current) return;
      current.qrUrl = url;
      current.expiresAt = Date.now() + LOGIN_TTL_MS;
      void QRCode.toDataURL(url, {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 280,
        color: { dark: '#111827', light: '#FFFFFF' },
      })
        .then((dataUrl) => {
          const latest = pendingLogins.get(loginId);
          if (!latest || latest.status !== 'waiting_qr') return;
          latest.qrDataUrl = dataUrl;
          latest.status = 'qr_ready';
          latest.expiresAt = Date.now() + LOGIN_TTL_MS;
        })
        .catch(() => {
          const latest = pendingLogins.get(loginId);
          if (!latest || latest.status !== 'waiting_qr') return;
          latest.status = 'qr_ready';
        });
    });

    base.on('pincall', (pin: string) => {
      const current = pendingLogins.get(loginId);
      if (!current) return;
      current.pincode = String(pin || '');
      current.status = 'pincode';
      current.expiresAt = Date.now() + LOGIN_TTL_MS;
    });

    base.on('update:authtoken', (tok: string) => {
      if (tok) issuedToken = String(tok);
    });

    void base.loginProcess
      .withQrCode({ v3: true })
      .then(async () => {
        try {
          await base.loginProcess.ready();
        } catch {
          // Keep issued session alive even if initial getProfile returns 404
        }
        const current = pendingLogins.get(loginId);
        if (!current) return;
        const client = new Client(base);
        const { sessionId, profile } = await storeAuthenticatedSession(client, storage, device);
        current.sessionId = sessionId;
        current.profile = profile;
        current.status = 'success';
        current.expiresAt = Date.now() + LOGIN_TTL_MS;
      })
      .catch(async (err) => {
        const current = pendingLogins.get(loginId);
        if (!current) return;
        if (issuedToken || base.authToken) {
          if (!base.authToken && issuedToken) base.authToken = issuedToken;
          const client = new Client(base);
          const { sessionId, profile } = await storeAuthenticatedSession(client, storage, device);
          current.sessionId = sessionId;
          current.profile = profile;
          current.status = 'success';
          current.expiresAt = Date.now() + LOGIN_TTL_MS;
          return;
        }
        current.status = 'error';
        current.errorCode = extractErrorCode(err);
        current.error = formatLineError(err);
      });

    res.json({ loginId, device, status: entry.status, expiresAt: entry.expiresAt });
  });

  app.get('/api/line/login/qr/status', (req: Request, res: Response) => {
    pruneMaps();
    const loginId = String(req.query.loginId || '').trim();
    const entry = pendingLogins.get(loginId);
    if (!entry || entry.mode !== 'qr') {
      res.status(404).json({ error: 'QRログインセッションが見つかりません。更新してください。' });
      return;
    }
    res.json({
      loginId: entry.id,
      status: entry.status,
      qrUrl: entry.qrUrl,
      qrDataUrl: entry.qrDataUrl,
      expiresAt: entry.expiresAt,
      pincode: entry.pincode,
      sessionId: entry.sessionId,
      profile: entry.profile,
      error: entry.error,
      errorCode: entry.errorCode,
    });
  });

  // Start Email + Password login via BaseClient directly so getProfile 404 never aborts valid authToken
  app.post('/api/line/login/password/start', (req: Request, res: Response) => {
    pruneMaps();
    const device = parseDevice(req.body?.device);
    const email = String(req.body?.email || '').trim();
    const password = String(req.body?.password || '');

    if (!email || !email.includes('@') || email.length > 200) {
      res.status(400).json({ error: '有効なメールアドレスを入力してください。' });
      return;
    }
    if (!password || password.length > 200) {
      res.status(400).json({ error: 'パスワードを入力してください。' });
      return;
    }

    const loginId = newOpaqueId();
    const now = Date.now();
    const entry: PendingLogin = {
      id: loginId,
      mode: 'password',
      device,
      status: 'pending',
      createdAt: now,
      expiresAt: now + LOGIN_TTL_MS,
    };
    pendingLogins.set(loginId, entry);

    const storage = new MemoryStorage();
    const base = new BaseClient({ device, storage });
    let issuedToken = '';

    base.on('pincall', (pin: string) => {
      const current = pendingLogins.get(loginId);
      if (!current) return;
      current.pincode = String(pin || '');
      current.status = 'pincode';
      current.expiresAt = Date.now() + LOGIN_TTL_MS;
    });

    base.on('update:authtoken', (tok: string) => {
      if (tok) issuedToken = String(tok);
    });

    void base.loginProcess
      .withPassword({
        email,
        password,
        pincode: generateSixDigitPin(),
      })
      .then(async () => {
        try {
          await base.loginProcess.ready();
        } catch {
          // Preserve valid authToken even when initial getProfile returns 404
        }
        const current = pendingLogins.get(loginId);
        if (!current) return;
        const client = new Client(base);
        const { sessionId, profile } = await storeAuthenticatedSession(client, storage, device);
        current.sessionId = sessionId;
        current.profile = profile;
        current.status = 'success';
        current.expiresAt = Date.now() + LOGIN_TTL_MS;
      })
      .catch(async (err) => {
        const current = pendingLogins.get(loginId);
        if (!current) return;
        if (issuedToken || base.authToken) {
          if (!base.authToken && issuedToken) base.authToken = issuedToken;
          const client = new Client(base);
          const { sessionId, profile } = await storeAuthenticatedSession(client, storage, device);
          current.sessionId = sessionId;
          current.profile = profile;
          current.status = 'success';
          current.expiresAt = Date.now() + LOGIN_TTL_MS;
          return;
        }
        current.status = 'error';
        current.errorCode = extractErrorCode(err);
        current.error = formatLineError(err);
      });

    res.json({ loginId, device, status: entry.status });
  });

  app.get('/api/line/login/password/status', (req: Request, res: Response) => {
    pruneMaps();
    const loginId = String(req.query.loginId || '').trim();
    const entry = pendingLogins.get(loginId);
    if (!entry || entry.mode !== 'password') {
      res.status(404).json({ error: 'ログインセッションが見つかりません。' });
      return;
    }
    res.json({
      loginId: entry.id,
      status: entry.status,
      pincode: entry.pincode,
      sessionId: entry.sessionId,
      profile: entry.profile,
      error: entry.error,
      errorCode: entry.errorCode,
    });
  });

  // Restore session via authToken or linejs session JSON without aborting on transient getProfile 404
  app.post('/api/line/login/token', async (req: Request, res: Response) => {
    try {
      const device = parseDevice(req.body?.device);
      const rawInput = String(req.body?.input || '').trim();
      if (!rawInput || rawInput.length > 64_000) {
        res.status(400).json({ error: 'アクセストークンまたはセッションJSONを入力してください。' });
        return;
      }

      let token = rawInput;
      const storage = new MemoryStorage();

      if (rawInput.startsWith('{')) {
        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(rawInput) as Record<string, unknown>;
        } catch {
          res.status(400).json({ error: 'セッションJSONの形式が正しくありません。' });
          return;
        }
        const extractedToken = String(parsed.accessToken || parsed.authToken || '').trim();
        if (!extractedToken) {
          res.status(400).json({ error: 'JSON内に accessToken / authToken が見つかりません。' });
          return;
        }
        token = extractedToken;
        if (parsed.storage && typeof parsed.storage === 'object' && !Array.isArray(parsed.storage)) {
          for (const [k, v] of Object.entries(parsed.storage as Record<string, unknown>)) {
            if (typeof k === 'string' && !k.startsWith('__') && k !== 'constructor' && k !== 'prototype') {
              await storage.set(k, v as Storage);
            }
          }
        }
        if (typeof parsed.refreshToken === 'string' && parsed.refreshToken.trim()) {
          await storage.set('refreshToken', parsed.refreshToken.trim());
        }
        if (parsed.expire !== undefined && parsed.expire !== null) {
          await storage.set('expire', parsed.expire as Storage);
        }
      }

      const base = new BaseClient({ device, storage });
      base.authToken = token;
      try {
        await base.loginProcess.ready();
      } catch (err) {
        const code = extractErrorCode(err);
        // Only reject immediately if LINE explicitly says unauthorized; tolerate transient getProfile 404
        if (code === 'AUTHENTICATION_FAILED' || String(err).includes('NotAuthorized')) {
          throw err;
        }
      }

      const client = new Client(base);
      const { sessionId, profile } = await storeAuthenticatedSession(client, storage, device);
      res.json({ sessionId, profile, device });
    } catch (err) {
      res.status(401).json({ error: formatLineError(err) });
    }
  });

  // Authenticated session info + exportable backup JSON
  app.get('/api/line/session', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。再ログインしてください。' });
      return;
    }
    await ensureSessionProfile(sess);
    const exportedStorage = await serializeStorage(sess.storage);
    res.json({
      profile: sess.profile,
      device: sess.device,
      sessionExport: {
        accessToken: sess.client.authToken,
        device: sess.device,
        storage: exportedStorage,
      },
    });
  });

  app.post('/api/line/logout', (req: Request, res: Response) => {
    const sessionId = String(req.headers['x-line-session'] || '').trim();
    if (sessionId) activeSessions.delete(sessionId);
    res.json({ ok: true });
  });

  // Friends list with multi-endpoint displayName resolution
  app.get('/api/line/friends', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    try {
      const force = req.query.force === '1';
      const friends = await fetchAndCacheFriends(sess, force);
      res.json({ friends });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Joined group chats + paginated message boxes with decrypted last message previews
  app.get('/api/line/chats', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    try {
      await ensureSessionProfile(sess);
      await fetchAndCacheFriends(sess, false);

      const chatMap = new Map<
        string,
        {
          mid: string;
          name: string;
          type: 'group' | 'direct' | 'square';
          memberCount?: number;
          lastMessage: string;
          lastTime: number;
          unreadCount: number;
          pictureUrl: string;
        }
      >();

      try {
        const joinedChats = await sess.client.fetchJoinedChats();
        for (const c of joinedChats) {
          const raw = asRecord(c.raw) || {};
          const extra = asRecord(raw.extra);
          const groupExtra = asRecord(extra?.groupExtra);
          const memberMids = asRecord(groupExtra?.memberMids) || {};
          const memberCount = Object.keys(memberMids).length;
          chatMap.set(String(c.mid), {
            mid: String(c.mid),
            name: String(c.name || raw.chatName || 'グループトーク'),
            type: 'group',
            memberCount: memberCount > 0 ? memberCount : undefined,
            lastMessage: '',
            lastTime: 0,
            unreadCount: 0,
            pictureUrl: makeAvatarProxyUrl(raw.picturePath),
          });
        }
      } catch {
        // ignore group fetch errors
      }

      // Fetch joined OpenChats (Square) via getJoinedSquareChats + getJoinedSquares + fetchMyEvents
      try {
        const squareMyMemberBySquare = new Map<string, string>();
        const joinedSquaresList: Array<Record<string, unknown>> = [];
        try {
          const sqRes = await sess.client.base.square.getJoinedSquares({ limit: 100 });
          const sqRec = asRecord(sqRes);
          if (Array.isArray(sqRec?.squares)) {
            for (const s of sqRec.squares) {
              const sRec = asRecord(s);
              if (sRec) joinedSquaresList.push(sRec);
            }
          }
          const membersMap = asRecord(sqRec?.members);
          if (membersMap) {
            for (const [sqMid, memVal] of Object.entries(membersMap)) {
              const memRec = asRecord(memVal);
              const myMemMid = String(memRec?.squareMemberMid || '');
              if (myMemMid) squareMyMemberBySquare.set(sqMid, myMemMid);
            }
          }
        } catch {
          // ignore
        }

        const cacheSquareMessage = (chatMid: string, msg: FormattedLineMessage) => {
          if (!chatMid || !msg.id) return;
          const prev = sess.squareMessageCache.get(chatMid) || [];
          const idx = prev.findIndex((m) => m.id === msg.id);
          if (idx >= 0) {
            prev[idx] = { ...prev[idx], ...msg };
          } else {
            prev.push(msg);
          }
          prev.sort((a, b) => a.createdTime - b.createdTime);
          if (prev.length > 200) prev.splice(0, prev.length - 200);
          sess.squareMessageCache.set(chatMid, prev);
        };

        // 1) Direct getJoinedSquareChats RPC on /SQ1 (most complete — response uses `chats`, `chatMembers`, `statuses`)
        try {
          const jscRes = await sess.client.base.request.request(
            [[12, 1, [[8, 3, 100]]]],
            'getJoinedSquareChats',
            4,
            true,
            '/SQ1',
          );
          const jscRec = asRecord(jscRes);
          const sqChats = Array.isArray(jscRec?.chats)
            ? jscRec.chats
            : Array.isArray(jscRec?.squareChats)
              ? jscRec.squareChats
              : [];
          const sqMembers = asRecord(jscRec?.chatMembers) || {};
          const sqStatuses = asRecord(jscRec?.statuses) || {};
          for (const scRaw of sqChats) {
            const sc = asRecord(scRaw);
            const chatMid = String(sc?.squareChatMid || '');
            const sqMid = String(sc?.squareMid || '');
            if (!chatMid) continue;
            const chatMem = asRecord(sqMembers[chatMid]);
            const myMemMid = String(
              chatMem?.squareMemberMid || squareMyMemberBySquare.get(sqMid) || '',
            );
            if (myMemMid) sess.squareMyMemberMids.set(chatMid, myMemMid);
            const st = asRecord(sqStatuses[chatMid]);
            const other = asRecord(st?.otherStatus);
            const memberCount = Number(other?.memberCount || 0) || undefined;
            const unread =
              extractBigIntNumber(other?.unreadMessageCount) ||
              extractBigIntNumber(asRecord(st?.selfStatus)?.unreadMessageCount);
            const lastSqMsg =
              asRecord(asRecord(st?.lastMessage)?.squareMessage) || asRecord(st?.lastMessage);
            const lastMsg = asRecord(lastSqMsg?.message);
            const lastSenderName = String(st?.senderDisplayName || '') || undefined;
            let lastMessage = '';
            let lastTime = 0;
            if (lastMsg) {
              const fromMid = String(lastMsg.from || '');
              const parsed = await decryptAndFormatMessage(sess, lastMsg, false, {
                isSquare: true,
                overrideSenderName: lastSenderName,
                overrideIsMy: Boolean(myMemMid && fromMid === myMemMid),
              });
              if (parsed) {
                lastMessage = parsed.text || '';
                lastTime = parsed.createdTime || extractBigIntNumber(lastMsg.createdTime);
                cacheSquareMessage(chatMid, parsed);
              }
            }
            chatMap.set(chatMid, {
              mid: chatMid,
              name: String(sc?.name || 'オープンチャット'),
              type: 'square',
              memberCount,
              lastMessage,
              lastTime,
              unreadCount: Math.max(0, unread),
              pictureUrl: makeObsAvatarProxyUrl(sc?.chatImageObsHash),
            });
          }
        } catch {
          // fall back to getJoinableSquareChats + fetchMyEvents
        }

        // 2) fetchMyEvents captures OpenChats, unread counts, and recent messages
        try {
          const evRes = await sess.client.base.square.fetchMyEvents({ limit: 200 });
          const events = Array.isArray(evRes?.events) ? evRes.events : [];
          for (const ev of events) {
            const evRec = asRecord(ev);
            const payload = asRecord(evRec?.payload);
            const created = asRecord(payload?.notifiedCreateSquareChatMember);
            if (created) {
              const chat = asRecord(created.chat);
              const chatMid = String(chat?.squareChatMid || '');
              const sqMid = String(chat?.squareMid || '');
              const member = asRecord(created.joinedMember);
              if (chatMid && member?.squareMemberMid) {
                sess.squareMyMemberMids.set(chatMid, String(member.squareMemberMid));
              }
              if (chatMid && !chatMap.has(chatMid)) {
                const myMemMid = squareMyMemberBySquare.get(sqMid);
                if (myMemMid) sess.squareMyMemberMids.set(chatMid, myMemMid);
                chatMap.set(chatMid, {
                  mid: chatMid,
                  name: String(chat?.name || 'オープンチャット'),
                  type: 'square',
                  lastMessage: '',
                  lastTime: extractBigIntNumber(evRec?.createdTime),
                  unreadCount: 0,
                  pictureUrl: makeObsAvatarProxyUrl(chat?.chatImageObsHash),
                });
              }
            }
            const notif =
              asRecord(payload?.notificationMessage) ||
              asRecord(payload?.receiveMessage) ||
              asRecord(payload?.sendMessage);
            if (notif) {
              const sqMsgWrap = asRecord(notif.squareMessage) || notif;
              const sqMsg = asRecord(sqMsgWrap?.message);
              const chatMid = String(notif.squareChatMid || sqMsg?.to || '');
              if (!chatMid) continue;
              const senderName = String(notif.senderDisplayName || '') || undefined;
              const myMemMid = sess.squareMyMemberMids.get(chatMid) || '';
              const fromMid = String(sqMsg?.from || '');
              const isMy = Boolean(payload?.sendMessage || (myMemMid && fromMid === myMemMid));
              if (sqMsg) {
                const parsed = await decryptAndFormatMessage(sess, sqMsg, true, {
                  isSquare: true,
                  overrideSenderName: senderName,
                  overrideIsMy: isMy,
                });
                if (parsed) {
                  cacheSquareMessage(chatMid, parsed);
                  const existing = chatMap.get(chatMid);
                  if (existing && existing.type === 'square') {
                    const unread = Number(notif.unreadCount || 0) || 0;
                    if (unread > existing.unreadCount) existing.unreadCount = unread;
                    if (parsed.createdTime >= existing.lastTime) {
                      existing.lastTime = parsed.createdTime;
                      if (parsed.text) existing.lastMessage = parsed.text;
                    }
                  }
                }
              }
            }
          }
        } catch {
          // ignore
        }

        // 3) Fallback: getJoinableSquareChats for joined squares not yet in chatMap
        for (const sq of joinedSquaresList.slice(0, 30)) {
          const sqMid = String(sq.mid || '');
          if (!sqMid) continue;
          const alreadyHas = [...chatMap.values()].some(
            (c) => c.type === 'square' && c.name === String(sq.name || ''),
          );
          if (alreadyHas) continue;
          try {
            const joinable = await sess.client.base.square.getJoinableSquareChats({
              request: { squareMid: sqMid, limit: 20 },
            });
            const jRec = asRecord(joinable);
            const list = Array.isArray(jRec?.squareChats) ? jRec.squareChats : [];
            const stMap = asRecord(jRec?.squareChatStatuses) || {};
            for (const scRaw of list) {
              const sc = asRecord(scRaw);
              const chatMid = String(sc?.squareChatMid || '');
              if (!chatMid || chatMap.has(chatMid)) continue;
              const myMemMid = squareMyMemberBySquare.get(sqMid);
              if (myMemMid) sess.squareMyMemberMids.set(chatMid, myMemMid);
              const st = asRecord(stMap[chatMid]);
              const other = asRecord(st?.otherStatus);
              const memberCount = Number(other?.memberCount || 0) || undefined;
              const unread = Math.max(0, extractBigIntNumber(other?.unreadMessageCount));
              const lastSqMsg =
                asRecord(asRecord(st?.lastMessage)?.squareMessage) || asRecord(st?.lastMessage);
              const lastMsg = asRecord(lastSqMsg?.message);
              const lastSenderName = String(st?.senderDisplayName || '') || undefined;
              let lastMessage = '';
              let lastTime = 0;
              if (lastMsg) {
                const parsed = await decryptAndFormatMessage(sess, lastMsg, false, {
                  isSquare: true,
                  overrideSenderName: lastSenderName,
                  overrideIsMy: Boolean(myMemMid && String(lastMsg.from || '') === myMemMid),
                });
                if (parsed) {
                  lastMessage = parsed.text || '';
                  lastTime = parsed.createdTime;
                  cacheSquareMessage(chatMid, parsed);
                }
              }
              chatMap.set(chatMid, {
                mid: chatMid,
                name: String(sc?.name || sq.name || 'オープンチャット'),
                type: 'square',
                memberCount,
                lastMessage,
                lastTime,
                unreadCount: unread,
                pictureUrl: makeObsAvatarProxyUrl(sc?.chatImageObsHash || sq.profileImageObsHash),
              });
            }
          } catch {
            // ignore per-square failure
          }
        }
      } catch {
        // ignore OpenChat fetch errors so regular chats still load
      }

      const rawBoxes: Array<Record<string, unknown>> = [];
      let maxChatId: string | undefined;
      for (let page = 0; page < 3; page++) {
        try {
          const boxesRes = await sess.client.base.talk.getMessageBoxes({
            messageBoxListRequest: {
              ...(maxChatId ? { maxChatId } : {}),
              activeOnly: false,
              messageBoxCountLimit: 100,
              lastMessagesPerMessageBoxCount: 1,
              withUnreadCount: true,
            },
          });
          const batch = Array.isArray(boxesRes?.messageBoxes)
            ? (boxesRes.messageBoxes as unknown as Array<Record<string, unknown>>)
            : [];
          if (batch.length === 0) break;
          rawBoxes.push(...batch);

          const hasNext = Boolean((boxesRes as unknown as Record<string, unknown>)?.hasNext);
          const lastBoxId = String(batch[batch.length - 1]?.id || '');
          if (!hasNext || !lastBoxId || lastBoxId === maxChatId) break;
          maxChatId = lastBoxId;
        } catch {
          break;
        }
      }

      // Resolve any unknown direct-chat MIDs before building response
      const unknownDirectMids = rawBoxes
        .map((b) => String(b.id || ''))
        .filter((mid) => mid.startsWith('u') && !sess.userCache.get(mid)?.displayName);
      if (unknownDirectMids.length > 0) {
        await hydrateContactsByMids(sess, unknownDirectMids);
      }

      for (const box of rawBoxes) {
        const mid = String(box.id || '');
        if (!mid) continue;
        const lastMsgs = Array.isArray(box.lastMessages)
          ? (box.lastMessages as Array<Record<string, unknown>>)
          : [];
        const last = lastMsgs[0];
        const lastMessage = last ? await getMessagePreviewFromRaw(sess, last) : '';
        const lastTime = last
          ? extractBigIntNumber(last.createdTime)
          : extractBigIntNumber(asRecord(box.lastDeliveredMessageId)?.deliveredTime || box.lastModifiedTime);
        let unreadCount = Math.max(0, Math.floor(extractBigIntNumber(box.unreadCount)));
        if (unreadCount === 0) {
          const seenId = safeBigInt(box.lastSeenMessageId);
          const delivId = safeBigInt(asRecord(box.lastDeliveredMessageId)?.messageId);
          if (seenId !== null && delivId !== null && seenId > 0n && delivId > seenId) {
            unreadCount = 1;
          }
        }
        const existing = chatMap.get(mid);
        if (existing) {
          if (lastMessage) existing.lastMessage = lastMessage;
          existing.lastTime = Math.max(existing.lastTime, lastTime);
          existing.unreadCount = Math.max(existing.unreadCount, unreadCount);
        } else {
          const cached = sess.userCache.get(mid);
          chatMap.set(mid, {
            mid,
            name: cached?.displayName || (mid.startsWith('u') ? mid.slice(0, 8) : 'トークルーム'),
            type: isSquareMid(mid) ? 'square' : mid.startsWith('u') ? 'direct' : 'group',
            lastMessage,
            lastTime,
            unreadCount,
            pictureUrl: cached?.pictureUrl || '',
          });
        }
      }

      // Parallel live unread refresh for OpenChats reporting 0 (up to 15 rooms)
      const zeroUnreadSquares = [...chatMap.values()]
        .filter((c) => c.type === 'square' && (!c.unreadCount || c.unreadCount === 0))
        .slice(0, 15);
      if (zeroUnreadSquares.length > 0) {
        await Promise.allSettled(
          zeroUnreadSquares.map(async (sqChat) => {
            try {
              const stRes = await sess.client.base.square.getSquareChatStatus({
                request: { squareChatMid: sqChat.mid },
              });
              const stRec = asRecord(stRes);
              const chatStatus = asRecord(stRec?.chatStatus) || stRec;
              const other = asRecord(chatStatus?.otherStatus);
              const selfSt = asRecord(chatStatus?.selfStatus);
              const liveUnread = Math.max(
                0,
                Math.floor(
                  extractBigIntNumber(other?.unreadMessageCount) ||
                    extractBigIntNumber(selfSt?.unreadMessageCount),
                ),
              );
              const liveMembers = Math.max(
                0,
                Math.floor(
                  extractBigIntNumber(other?.memberCount) ||
                    extractBigIntNumber(selfSt?.memberCount),
                ),
              );
              if (liveUnread > sqChat.unreadCount) sqChat.unreadCount = liveUnread;
              if (liveMembers > 0 && !sqChat.memberCount) sqChat.memberCount = liveMembers;
              const lastSqMsg =
                asRecord(asRecord(chatStatus?.lastMessage)?.squareMessage) ||
                asRecord(chatStatus?.lastMessage);
              const lastMsg = asRecord(lastSqMsg?.message);
              if (lastMsg && !sqChat.lastMessage) {
                const parsed = await decryptAndFormatMessage(sess, lastMsg, false, {
                  isSquare: true,
                });
                if (parsed) {
                  sqChat.lastMessage = parsed.text || '';
                  if (parsed.createdTime > sqChat.lastTime) {
                    sqChat.lastTime = parsed.createdTime;
                  }
                }
              }
            } catch {
              // ignore per-room status errors
            }
          }),
        );
      }

      const chats = [...chatMap.values()].sort((a, b) => (b.lastTime || 0) - (a.lastTime || 0));
      const totalUnread = chats.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
      res.json({ chats, totalUnread });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Recent messages (supports Talk 1:1/group AND OpenChat Square) with E2EE decryption & read receipts
  app.get('/api/line/messages', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.query.to || '').trim();
    if (!isValidMid(to)) {
      res.status(400).json({ error: '無効なトークIDです。' });
      return;
    }
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);

    try {
      await ensureSessionProfile(sess);

      // OpenChat (Square) message history — query FORWARD/default, BACKWARD w/ inclusive, and merge with cached/sent messages
      if (isSquareMid(to)) {
        const mySqMemberMid = sess.squareMyMemberMids.get(to) || '';
        const mergedById = new Map<string, FormattedLineMessage>();
        const destroyedIds = new Set<string>();

        const mergeCached = sess.squareMessageCache.get(to) || [];
        for (const cm of mergeCached) {
          if (cm.id) mergedById.set(cm.id, cm);
        }

        const collectSquareEvents = async (evRes: unknown) => {
          const evRec = asRecord(evRes);
          const events = Array.isArray(evRec?.events) ? evRec.events : [];
          for (const ev of events) {
            const payload = asRecord(asRecord(ev)?.payload);
            const destroy = asRecord(payload?.notifiedDestroyMessage);
            if (destroy?.messageId) {
              destroyedIds.add(String(destroy.messageId));
              continue;
            }
            const wrap =
              asRecord(payload?.receiveMessage) ||
              asRecord(payload?.sendMessage) ||
              asRecord(payload?.notificationMessage) ||
              asRecord(payload?.mutateMessage);
            if (!wrap) continue;
            const sqMsg =
              asRecord(wrap.squareMessage) ||
              asRecord(asRecord(wrap.mutatedMessage)?.squareMessage) ||
              wrap;
            const msg = asRecord(sqMsg?.message);
            if (!msg) continue;
            const from = String(msg.from || '');
            const isMy = Boolean(
              payload?.sendMessage || (mySqMemberMid && from === mySqMemberMid),
            );
            const senderName = String(wrap.senderDisplayName || '') || undefined;
            const parsed = await decryptAndFormatMessage(sess, msg, true, {
              isSquare: true,
              overrideSenderName: senderName,
              overrideIsMy: isMy,
            });
            if (!parsed || !parsed.id) continue;
            const reactStatus = asRecord(sqMsg?.messageReactionStatus);
            if (reactStatus) {
              const countMap = asRecord(reactStatus.countByType);
              const listReact: Array<{ type: ReactionKey; count: number }> = [];
              if (countMap) {
                for (const [k, v] of Object.entries(countMap)) {
                  const key = normalizeReactionKey(k) ?? normalizeReactionKey(Number(k));
                  const cnt = Number(v || 0);
                  if (key && cnt > 0) listReact.push({ type: key, count: cnt });
                }
              }
              if (listReact.length > 0) parsed.reactions = listReact;
              const myR = asRecord(reactStatus.myReaction);
              const myKey = normalizeReactionKey(myR?.type);
              if (myKey) parsed.myReaction = myKey;
            }
            mergedById.set(parsed.id, parsed);
          }
          return evRec;
        };

        // 1) Default / FORWARD fetch (matches @evex-dev/linejs SquareChat.listen)
        let firstSyncToken: string | undefined;
        try {
          const evRes1 = await sess.client.base.square.fetchSquareChatEvents({
            squareChatMid: to,
            limit,
            direction: 'FORWARD',
          });
          const rec1 = await collectSquareEvents(evRes1);
          if (typeof rec1?.syncToken === 'string' && rec1.syncToken) {
            firstSyncToken = rec1.syncToken;
          }
          // Walk up to 2 extra forward pages if the first page was full
          let curToken = firstSyncToken;
          let lastLen = Array.isArray(rec1?.events) ? rec1.events.length : 0;
          for (let page = 0; page < 2 && curToken && lastLen >= limit; page++) {
            const evMore = await sess.client.base.square.fetchSquareChatEvents({
              squareChatMid: to,
              limit,
              syncToken: curToken,
              direction: 'FORWARD',
            });
            const recMore = await collectSquareEvents(evMore);
            const nextToken = typeof recMore?.syncToken === 'string' ? recMore.syncToken : '';
            lastLen = Array.isArray(recMore?.events) ? recMore.events.length : 0;
            if (!nextToken || nextToken === curToken) break;
            curToken = nextToken;
          }
        } catch {
          // try BACKWARD below
        }

        // 2) Also try BACKWARD (with syncToken if obtained) to grab latest messages
        try {
          const evRes2 = await sess.client.base.square.fetchSquareChatEvents({
            squareChatMid: to,
            limit,
            ...(firstSyncToken ? { syncToken: firstSyncToken } : {}),
            direction: 'BACKWARD',
          });
          await collectSquareEvents(evRes2);
        } catch {
          // ignore if rejected
        }

        // 3) Check getSquareChatStatus for latest message if still empty
        if (mergedById.size === 0) {
          try {
            const stRes = await sess.client.base.square.getSquareChatStatus({
              request: { squareChatMid: to },
            });
            const chatStatus = asRecord(asRecord(stRes)?.chatStatus);
            const lastSq =
              asRecord(asRecord(chatStatus?.lastMessage)?.squareMessage) ||
              asRecord(chatStatus?.lastMessage);
            const lastMsg = asRecord(lastSq?.message);
            if (lastMsg) {
              const parsed = await decryptAndFormatMessage(sess, lastMsg, true, {
                isSquare: true,
                overrideSenderName: String(chatStatus?.senderDisplayName || '') || undefined,
                overrideIsMy: Boolean(mySqMemberMid && String(lastMsg.from || '') === mySqMemberMid),
              });
              if (parsed?.id) mergedById.set(parsed.id, parsed);
            }
          } catch {
            // ignore
          }
        }

        // 4) Always pull recent matching messages from fetchMyEvents as final safety net
        if (mergedById.size <= 1) {
          try {
            const myEv = await sess.client.base.square.fetchMyEvents({ limit: 200 });
            const allEv = Array.isArray(myEv?.events) ? myEv.events : [];
            for (const ev of allEv) {
              const payload = asRecord(asRecord(ev)?.payload);
              const wrap =
                asRecord(payload?.notificationMessage) ||
                asRecord(payload?.receiveMessage) ||
                asRecord(payload?.sendMessage);
              if (!wrap) continue;
              const sqMsg = asRecord(wrap.squareMessage) || wrap;
              const msg = asRecord(sqMsg?.message);
              const evChatMid = String(wrap.squareChatMid || msg?.to || '');
              if (evChatMid !== to || !msg) continue;
              const parsed = await decryptAndFormatMessage(sess, msg, true, {
                isSquare: true,
                overrideSenderName: String(wrap.senderDisplayName || '') || undefined,
                overrideIsMy: Boolean(
                  payload?.sendMessage || (mySqMemberMid && String(msg.from || '') === mySqMemberMid),
                ),
              });
              if (parsed?.id) mergedById.set(parsed.id, parsed);
            }
          } catch {
            // ignore
          }
        }

        const formatted = [...mergedById.values()]
          .filter((m) => !destroyedIds.has(m.id))
          .sort((a, b) => a.createdTime - b.createdTime);
        sess.squareMessageCache.set(to, formatted.slice(-200));

        const byId = new Map(formatted.map((m) => [m.id, m]));
        for (const m of formatted) {
          if (m.relatedMessageId && byId.has(m.relatedMessageId)) {
            const ref = byId.get(m.relatedMessageId)!;
            m.replyPreview = {
              id: ref.id,
              senderName: ref.senderName,
              text: ref.text || `[${ref.kind}]`,
            };
          }
        }
        res.json({ messages: formatted.slice(-limit) });
        return;
      }

      const rawMessages = await sess.client.base.talk.getRecentMessagesV2({
        messageBoxId: to,
        messagesCount: limit,
      });
      const list = Array.isArray(rawMessages)
        ? (rawMessages as unknown as Array<Record<string, unknown>>)
        : [];

      // Hydrate unknown sender names/avatars for group chats
      const unknownSenders = list
        .map((m) => String(m.from || ''))
        .filter((mid) => mid.startsWith('u') && mid !== sess.profile.mid && !sess.userCache.get(mid)?.displayName);
      if (unknownSenders.length > 0) {
        await hydrateContactsByMids(sess, unknownSenders);
      }

      const formatted: FormattedLineMessage[] = [];
      for (const m of list) {
        const parsed = await decryptAndFormatMessage(sess, m, true);
        if (parsed) formatted.push(parsed);
      }
      formatted.reverse();

      // Compute read receipts (既読) via talk.getMessageReadRange
      if (formatted.some((m) => m.isMyMessage)) {
        try {
          const readRes = await sess.client.base.talk.getMessageReadRange({
            chatIds: [to],
            syncReason: 'AUTO_REPAIR',
          });
          const chatRange = Array.isArray(readRes)
            ? readRes.find((r) => String(r?.chatId || '') === to) || readRes[0]
            : undefined;
          const rangesMap = asRecord(chatRange?.ranges);
          if (rangesMap) {
            const readerHighWater: Array<{ maxId: bigint | null; maxTime: number }> = [];
            for (const [readerMid, entriesRaw] of Object.entries(rangesMap)) {
              if (!readerMid || (sess.profile.mid && readerMid === sess.profile.mid)) continue;
              const entries = Array.isArray(entriesRaw) ? entriesRaw : [];
              let maxId: bigint | null = null;
              let maxTime = 0;
              for (const entryRaw of entries) {
                const entry = asRecord(entryRaw);
                if (!entry) continue;
                const endId = safeBigInt(entry.endMessageId);
                if (endId !== null && (maxId === null || endId > maxId)) maxId = endId;
                const endTime = extractBigIntNumber(entry.endTime);
                if (endTime > maxTime) maxTime = endTime;
              }
              if (maxId !== null || maxTime > 0) {
                readerHighWater.push({ maxId, maxTime });
              }
            }

            if (readerHighWater.length > 0) {
              for (const m of formatted) {
                if (!m.isMyMessage) continue;
                const msgIdBig = safeBigInt(m.id);
                let count = 0;
                for (const r of readerHighWater) {
                  if (msgIdBig !== null && r.maxId !== null) {
                    if (r.maxId >= msgIdBig) count++;
                  } else if (m.createdTime > 0 && r.maxTime > 0) {
                    if (r.maxTime >= m.createdTime) count++;
                  }
                }
                if (count > 0) m.readCount = count;
              }
            }
          }
        } catch {
          // ignore read receipt fetch failure gracefully
        }
      }

      // Attach reply quote previews by matching relatedMessageId within fetched messages
      const byId = new Map(formatted.map((m) => [m.id, m]));
      for (const m of formatted) {
        if (m.relatedMessageId && byId.has(m.relatedMessageId)) {
          const ref = byId.get(m.relatedMessageId)!;
          m.replyPreview = {
            id: ref.id,
            senderName: ref.senderName,
            text: ref.text || `[${ref.kind}]`,
          };
        }
      }

      res.json({ messages: formatted });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Send text message (supports optional relatedMessageId for replies)
  app.post('/api/line/messages/send', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const text = String(req.body?.text || '').trim();
    const relatedRaw = String(req.body?.relatedMessageId || '').trim();
    const relatedMessageId = isValidMessageId(relatedRaw) ? relatedRaw : undefined;
    const mentionMidsRaw = Array.isArray(req.body?.mentions) ? req.body.mentions : [];
    const mentionEntries = mentionMidsRaw
      .map((item: unknown) => {
        const rec = asRecord(item);
        if (!rec) return null;
        const m = String(rec.mid || '').trim();
        const s = Math.max(0, Math.floor(Number(rec.start) || 0));
        const e = Math.max(s, Math.floor(Number(rec.end) || 0));
        if (!isValidMid(m) || e <= s || e > text.length) return null;
        return { S: String(s), E: String(e), M: m };
      })
      .filter((x: { S: string; E: string; M: string } | null): x is { S: string; E: string; M: string } => Boolean(x));
    const mentionMeta =
      mentionEntries.length > 0
        ? { MENTION: JSON.stringify({ MENTIONEES: mentionEntries }) }
        : undefined;

    if (!isValidMid(to)) {
      res.status(400).json({ error: '送信先が正しくありません。' });
      return;
    }
    if (!text || text.length > 4000) {
      res.status(400).json({ error: 'メッセージを入力してください（4000文字以内）。' });
      return;
    }

    if (isSquareMid(to)) {
      try {
        const sent = await sess.client.base.square.sendMessage({
          squareChatMid: to,
          text,
          ...(mentionMeta ? { contentMetadata: mentionMeta } : {}),
          ...(relatedMessageId ? { relatedMessageId } : {}),
        });
        const sentMsg = asRecord(asRecord(asRecord(sent)?.createdSquareMessage)?.message);
        const messageObj: FormattedLineMessage = {
          id: String(sentMsg?.id || `local-${Date.now()}`),
          from: sess.squareMyMemberMids.get(to) || sess.profile.mid,
          text,
          contentType: 'NONE',
          kind: 'text',
          createdTime: extractBigIntNumber(sentMsg?.createdTime) || Date.now(),
          isMyMessage: true,
          ...(relatedMessageId ? { relatedMessageId } : {}),
        };
        const cachedSq = sess.squareMessageCache.get(to) || [];
        cachedSq.push(messageObj);
        sess.squareMessageCache.set(to, cachedSq.slice(-200));
        res.json({ ok: true, message: messageObj });
      } catch (err) {
        res.status(500).json({ error: formatLineError(err) });
      }
      return;
    }

    try {
      const sent = await sess.client.base.talk.sendMessage({
        to,
        text,
        e2ee: true,
        ...(mentionMeta ? { contentMetadata: mentionMeta } : {}),
        ...(relatedMessageId ? { relatedMessageId } : {}),
      });
      const sentRaw = asRecord(sent) || {};
      res.json({
        ok: true,
        message: {
          id: String(sentRaw.id || `local-${Date.now()}`),
          from: sess.profile.mid,
          text,
          contentType: 'NONE',
          kind: 'text',
          createdTime: extractBigIntNumber(sentRaw.createdTime) || Date.now(),
          isMyMessage: true,
          ...(relatedMessageId ? { relatedMessageId } : {}),
        } satisfies FormattedLineMessage,
      });
    } catch {
      try {
        await sess.client.sendCompactMessage(to, text);
        res.json({
          ok: true,
          message: {
            id: `local-${Date.now()}`,
            from: sess.profile.mid,
            text,
            contentType: 'NONE',
            kind: 'text',
            createdTime: Date.now(),
            isMyMessage: true,
            ...(relatedMessageId ? { relatedMessageId } : {}),
          } satisfies FormattedLineMessage,
        });
      } catch (err2) {
        res.status(500).json({ error: formatLineError(err2) });
      }
    }
  });

  // React to a message (NICE / LOVE / FUN / AMAZING / SAD / OMG / UNDO)
  app.post('/api/line/messages/react', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const messageId = String(req.body?.messageId || '').trim();
    const rawReaction = String(req.body?.reaction || '').trim().toUpperCase();
    if (!isValidMid(to) || !isValidMessageId(messageId)) {
      res.status(400).json({ error: '対象メッセージが正しくありません。' });
      return;
    }
    if (rawReaction !== 'UNDO' && !VALID_REACTIONS.has(rawReaction)) {
      res.status(400).json({ error: 'リアクション種別が正しくありません。' });
      return;
    }

    try {
      if (isSquareMid(to)) {
        const reqSeq = await sess.client.base.getReqseq('sq');
        await sess.client.base.square.reactToMessage({
          request: {
            reqSeq,
            squareChatMid: to,
            messageId,
            reactionType: rawReaction as ReactionKey | 'UNDO',
          },
        });
      } else {
        const msgIdBig = BigInt(messageId);
        if (rawReaction === 'UNDO') {
          const reqSeq = await sess.client.base.getReqseq();
          await sess.client.base.talk.cancelReaction({
            cancelReactionRequest: {
              reqSeq,
              messageId: msgIdBig,
            },
          });
        } else {
          await sess.client.base.talk.react({
            id: msgIdBig,
            reaction: rawReaction as ReactionKey,
          });
        }
      }
      res.json({ ok: true, reaction: rawReaction });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Unsend own message (送信取消)
  app.post('/api/line/messages/unsend', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const messageId = String(req.body?.messageId || '').trim();
    if (!isValidMid(to) || !isValidMessageId(messageId)) {
      res.status(400).json({ error: '対象メッセージが正しくありません。' });
      return;
    }
    try {
      if (isSquareMid(to)) {
        await sess.client.base.square.unsendMessage({
          squareChatMid: to,
          messageId,
        });
      } else {
        const seq = await sess.client.base.getReqseq();
        await sess.client.base.talk.unsendMessage({
          seq,
          messageId,
        });
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Delete message (Square destroyMessage when permitted, otherwise local-only signal)
  app.post('/api/line/messages/delete', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const messageId = String(req.body?.messageId || '').trim();
    if (!isValidMid(to) || !isValidMessageId(messageId)) {
      res.status(400).json({ error: '対象メッセージが正しくありません。' });
      return;
    }
    if (isSquareMid(to)) {
      try {
        await sess.client.base.square.destroyMessage({
          squareChatMid: to,
          messageId,
        });
        res.json({ ok: true, localOnly: false });
        return;
      } catch {
        res.json({ ok: true, localOnly: true });
        return;
      }
    }
    res.json({ ok: true, localOnly: true });
  });

  // Save text or sticker to Keep Memo (self chat)
  app.post('/api/line/messages/keep', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    if (!sess.profile.mid || !isValidMid(sess.profile.mid)) {
      res.status(400).json({ error: '自分のKeepメモ送信先を取得できませんでした。' });
      return;
    }
    const text = String(req.body?.text || '').trim();
    const stickerId = String(req.body?.stickerId || '').trim();
    const packageId = String(req.body?.packageId || '').trim();
    const version = String(req.body?.version || '1').trim();
    try {
      if (/^\d{1,16}$/.test(stickerId) && /^\d{1,16}$/.test(packageId)) {
        await sess.client.base.talk.sendMessage({
          to: sess.profile.mid,
          contentType: 'STICKER',
          contentMetadata: {
            STKID: stickerId,
            STKPKGID: packageId,
            STKVER: /^\d{1,8}$/.test(version) ? version : '1',
          },
        });
      } else if (text) {
        await sess.client.base.talk.sendMessage({
          to: sess.profile.mid,
          text: text.slice(0, 4000),
        });
      } else {
        res.status(400).json({ error: '保存する内容がありません。' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Report message (Square summary report)
  app.post('/api/line/messages/report', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const messageId = String(req.body?.messageId || '').trim();
    if (!isValidMid(to) || !isValidMessageId(messageId)) {
      res.status(400).json({ error: '対象メッセージが正しくありません。' });
      return;
    }
    if (!isSquareMid(to)) {
      res.status(400).json({ error: '通常トークの通報は公式LINEアプリから行ってください。' });
      return;
    }
    try {
      const squareObj = asRecord(sess.client.base.square);
      if (typeof squareObj?.reportMessageSummary === 'function') {
        await (squareObj.reportMessageSummary as (arg: unknown) => Promise<unknown>)({
          request: {
            squareChatMid: to,
            messageIdFrom: messageId,
            messageIdTo: messageId,
            reportType: 1,
          },
        });
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // List owned sticker packages (Shop API + recently sent packs + official LINE free fallback)
  app.get('/api/line/stickers', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }

    const foundPackages = new Map<string, string>();
    // 1) Try LINE Shop Thrift endpoints for owned & purchased sticker packs
    const shopArgs: Parameters<typeof sess.client.base.request.request>[0] = [
      [11, 2, 'stickershop'],
      [8, 3, 0],
      [8, 4, 100],
      [12, 5, [[11, 1, 'ja'], [11, 2, 'JP']]],
    ];
    for (const [path, method] of [
      ['/SHOP4', 'getPurchasedProducts'],
      ['/TSHOP4', 'getPurchasedProducts'],
      ['/SHOP4', 'getOwnedProductSummaries'],
      ['/TSHOP4', 'getOwnedProductSummaries'],
    ] as const) {
      try {
        const result = await sess.client.base.request.request(shopArgs, method, 4, true, path);
        collectPackageRefsFromShopResult(result, foundPackages);
      } catch {
        // continue to next endpoint
      }
    }

    const ownedFromShop = foundPackages.size > 0;
    // 2) Merge sticker packages the user has actually sent in this session
    for (const [pkgId, ver] of sess.ownedStickerPackages) {
      if (!foundPackages.has(pkgId)) foundPackages.set(pkgId, ver);
    }

    let source: 'owned' | 'mixed' | 'default' = ownedFromShop ? 'owned' : 'mixed';
    if (foundPackages.size === 0) {
      source = 'default';
    }

    const targets: Array<{ id: string; version: string; isDefault?: boolean }> = [];
    for (const [id, version] of foundPackages) {
      targets.push({ id, version, isDefault: false });
    }
    // Always append official default free packs at the end if owned list is small or empty
    if (targets.length < 4) {
      for (const d of DEFAULT_FREE_STICKER_PACKAGES) {
        if (!foundPackages.has(d.id)) {
          targets.push({ id: d.id, version: d.version, isDefault: true });
        }
      }
    }

    const resolved = await Promise.all(
      targets.slice(0, 24).map(async (t): Promise<StickerPackageInfo | null> => {
        const info = await fetchStickerProductMeta(t.id, t.version);
        return info ? { ...info, isDefault: Boolean(t.isDefault) } : null;
      }),
    );
    const packages = resolved.filter((p): p is StickerPackageInfo => p !== null);
    res.json({ packages, source });
  });

  // Load any specific sticker package by numeric ID or LINE Store URL
  app.get('/api/line/stickers/package', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const raw = String(req.query.id || '').trim();
    const urlMatch = /product\/(\d{1,16})/.exec(raw);
    const pkgId = urlMatch ? urlMatch[1] : raw;
    if (!/^\d{1,16}$/.test(pkgId)) {
      res.status(400).json({ error: '有効なスタンプパックID（数字）またはストアURLを入力してください。' });
      return;
    }
    const info = await fetchStickerProductMeta(pkgId, '1');
    if (!info) {
      res.status(404).json({ error: 'スタンプパックが見つかりませんでした。' });
      return;
    }
    sess.ownedStickerPackages.set(info.packageId, info.version);
    res.json({ package: info });
  });

  // Send a sticker message to Talk or OpenChat
  app.post('/api/line/messages/sticker', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const packageId = String(req.body?.packageId || '').trim();
    const stickerId = String(req.body?.stickerId || '').trim();
    const version = String(req.body?.version || '1').trim();

    if (!isValidMid(to)) {
      res.status(400).json({ error: '送信先が正しくありません。' });
      return;
    }
    if (!/^\d{1,16}$/.test(packageId) || !/^\d{1,16}$/.test(stickerId)) {
      res.status(400).json({ error: 'スタンプIDが正しくありません。' });
      return;
    }
    const safeVer = /^\d{1,8}$/.test(version) ? version : '1';
    const cleanMeta: Record<string, string> = {
      STKID: stickerId,
      STKPKGID: packageId,
      STKVER: safeVer,
    };

    const sendSquareSticker = async (metaToSend: Record<string, string>) => {
      return await sess.client.base.square.sendMessage({
        squareChatMid: to,
        contentType: 'STICKER',
        contentMetadata: metaToSend,
      });
    };

    try {
      let sentId = `local-${Date.now()}`;
      let createdTime = Date.now();
      if (isSquareMid(to)) {
        let sent: unknown;
        try {
          sent = await sendSquareSticker(cleanMeta);
        } catch {
          try {
            // Retry with STKOPT='A' (some animated/official packs expect an explicit option) or minimal STKVER='1'
            sent = await sendSquareSticker({ ...cleanMeta, STKVER: '1' });
          } catch {
            // Final fallback: direct SquareService sendMessage with numeric ContentType.STICKER (7)
            sent = await sess.client.base.square.sendMessage({
              squareChatMid: to,
              contentType: 7 as unknown as 'STICKER',
              contentMetadata: { ...cleanMeta, STKTXT: '[スタンプ]' },
            });
          }
        }
        const sentMsg = asRecord(asRecord(asRecord(sent)?.createdSquareMessage)?.message);
        sentId = String(sentMsg?.id || sentId);
        createdTime = extractBigIntNumber(sentMsg?.createdTime) || createdTime;
      } else {
        try {
          const sent = await sess.client.base.talk.sendMessage({
            to,
            contentType: 'STICKER',
            contentMetadata: cleanMeta,
          });
          const sentRaw = asRecord(sent) || {};
          sentId = String(sentRaw.id || sentId);
          createdTime = extractBigIntNumber(sentRaw.createdTime) || createdTime;
        } catch {
          const sent = await sess.client.base.talk.sendMessage({
            to,
            contentType: 'STICKER',
            contentMetadata: { ...cleanMeta, STKVER: '1', STKTXT: '[スタンプ]' },
          });
          const sentRaw = asRecord(sent) || {};
          sentId = String(sentRaw.id || sentId);
          createdTime = extractBigIntNumber(sentRaw.createdTime) || createdTime;
        }
      }

      sess.ownedStickerPackages.set(packageId, safeVer);
      const stickerMessage: FormattedLineMessage = {
        id: sentId,
        from: isSquareMid(to) ? sess.squareMyMemberMids.get(to) || sess.profile.mid : sess.profile.mid,
        text: '[スタンプ]',
        contentType: 'STICKER',
        kind: 'sticker',
        createdTime,
        isMyMessage: true,
        stickerId,
        stickerPackageId: packageId,
        stickerVersion: safeVer,
        stickerUrl: `https://stickershop.line-scdn.net/stickershop/v1/sticker/${stickerId}/android/sticker.png`,
        stickerFallbackUrl: `https://stickershop.line-scdn.net/stickershop/v1/sticker/${stickerId}/iPhone/sticker@2x.png`,
      };
      if (isSquareMid(to)) {
        const cachedSq = sess.squareMessageCache.get(to) || [];
        cachedSq.push(stickerMessage);
        sess.squareMessageCache.set(to, cachedSq.slice(-200));
      }
      res.json({ ok: true, message: stickerMessage });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Upload & send image, video, or generic file via LINE OBS
  app.post('/api/line/messages/upload', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }

    const to = String(req.body?.to || '').trim();
    const rawKind = String(req.body?.kind || 'file').trim().toLowerCase();
    const kind: 'image' | 'video' | 'audio' | 'file' =
      rawKind === 'image'
        ? 'image'
        : rawKind === 'video'
          ? 'video'
          : rawKind === 'audio'
            ? 'audio'
            : 'file';
    const defaultName =
      kind === 'image'
        ? 'image.jpg'
        : kind === 'video'
          ? 'video.mp4'
          : kind === 'audio'
            ? 'voice.webm'
            : 'file.bin';
    const rawFileName = String(req.body?.fileName || defaultName);
    const fileName = sanitizeFileName(rawFileName, defaultName);
    const rawMime = String(req.body?.mimeType || 'application/octet-stream').trim().toLowerCase();
    const safeMime = /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(rawMime)
      ? rawMime
      : kind === 'image'
        ? 'image/jpeg'
        : kind === 'audio'
          ? 'audio/webm'
          : 'application/octet-stream';
    const dataBase64 = String(req.body?.dataBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();

    if (!isValidMid(to)) {
      res.status(400).json({ error: '送信先が正しくありません。' });
      return;
    }
    if (!dataBase64) {
      res.status(400).json({ error: 'ファイルデータが空です。' });
      return;
    }
    if (dataBase64.length > Math.ceil(MAX_UPLOAD_BYTES * 1.4)) {
      res.status(413).json({ error: 'ファイルサイズは15MB以下にしてください。' });
      return;
    }

    const buf = Buffer.from(dataBase64, 'base64');
    if (buf.length === 0) {
      res.status(400).json({ error: '有効なファイルデータを読み込めませんでした。' });
      return;
    }
    if (buf.length > MAX_UPLOAD_BYTES) {
      res.status(413).json({ error: 'ファイルサイズは15MB以下にしてください。' });
      return;
    }

    try {
      const blob = new Blob([buf], { type: safeMime });
      let messageId = '';

      if (kind === 'file') {
        try {
          const reserved = await sess.client.base.talk.sendMessage({
            to,
            contentType: 'FILE',
            contentMetadata: {
              FILE_NAME: fileName,
              FILE_SIZE: String(buf.length),
            },
          });
          const reservedRaw = asRecord(reserved);
          const reservedId = String(reservedRaw?.id || '');
          if (reservedId) {
            const uploaded = await sess.client.base.obs.uploadObjTalk(
              to,
              'file',
              blob,
              reservedId,
              fileName,
            );
            messageId = uploaded.objId || reservedId;
          }
        } catch {
          // Fall back to direct reqseq upload if reservation fails
        }
      }

      if (!messageId) {
        try {
          const uploaded = await sess.client.base.obs.uploadObjTalk(
            to,
            kind,
            blob,
            undefined,
            fileName,
          );
          messageId = uploaded.objId || `local-${Date.now()}`;
        } catch (uploadErr) {
          if (kind === 'audio') {
            const uploaded = await sess.client.base.obs.uploadObjTalk(
              to,
              'file',
              blob,
              undefined,
              fileName,
            );
            messageId = uploaded.objId || `local-${Date.now()}`;
          } else {
            throw uploadErr;
          }
        }
      }

      const ct =
        kind === 'image'
          ? 'IMAGE'
          : kind === 'video'
            ? 'VIDEO'
            : kind === 'audio'
              ? 'AUDIO'
              : 'FILE';
      const validId = isValidMessageId(messageId);
      const isSq = isSquareMid(to);
      const message: FormattedLineMessage = {
        id: messageId,
        from: isSq ? sess.squareMyMemberMids.get(to) || sess.profile.mid : sess.profile.mid,
        text:
          kind === 'image'
            ? '[画像]'
            : kind === 'video'
              ? '[動画]'
              : kind === 'audio'
                ? '[音声メッセージ]'
                : fileName,
        contentType: ct,
        kind,
        createdTime: Date.now(),
        isMyMessage: true,
        fileName: kind === 'file' || kind === 'audio' ? fileName : undefined,
        fileSize: kind === 'file' || kind === 'audio' ? buf.length : undefined,
        mediaUrl:
          validId && (kind === 'image' || kind === 'video')
            ? makeMediaProxyUrl(sess.id, messageId, true, 'image', isSq)
            : undefined,
        downloadUrl: validId ? makeMediaProxyUrl(sess.id, messageId, false, kind, isSq) : undefined,
      };
      if (isSq) {
        const cachedSq = sess.squareMessageCache.get(to) || [];
        cachedSq.push(message);
        sess.squareMessageCache.set(to, cachedSq.slice(-200));
      }
      res.json({ ok: true, message });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Authenticated OBS media download proxy with HTTP Range/206 support (required by iOS Safari <video>)
  app.get('/api/line/media', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req, true);
    if (!sess) {
      res.status(401).end();
      return;
    }
    const messageId = String(req.query.id || '').trim();
    const isPreview = req.query.preview === '1';
    const rawHint = String(req.query.kind || '').trim().toLowerCase();
    const hintKind =
      rawHint === 'video' || rawHint === 'image' || rawHint === 'audio' || rawHint === 'file'
        ? rawHint
        : undefined;
    if (!isValidMessageId(messageId)) {
      res.status(400).end();
      return;
    }

    const rawRange = String(req.headers.range || '').trim();
    const validRange = /^bytes=\d*-\d*$/.test(rawRange) ? rawRange : '';

    const isSquare = req.query.square === '1';
    const fetchObs = async (previewFlag: boolean) => {
      const targetUrl = sess.client.base.obs.getMessageDataUrl(messageId, previewFlag, isSquare);
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.line-apps.com')) {
        return null;
      }
      const headers: Record<string, string> = {
        accept: '*/*',
        'x-line-application': sess.client.base.request.systemType,
        'x-Line-access': sess.client.base.authToken || '',
      };
      if (validRange && !previewFlag) headers.Range = validRange;
      return await sess.client.base.fetch(targetUrl, { headers });
    };

    try {
      let upstream = await fetchObs(isPreview);
      // If thumbnail/preview 404s, automatically retry with full media
      if (isPreview && (!upstream || upstream.status === 404)) {
        upstream = await fetchObs(false);
      }
      if (!upstream || !upstream.ok) {
        res.status(upstream?.status === 404 ? 404 : 502).end();
        return;
      }

      const rawCt = (upstream.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim();
      const buf = Buffer.from(await upstream.arrayBuffer());
      const ct = sniffMediaMime(buf, rawCt, hintKind);

      res.setHeader('Content-Type', ct);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (!ct.startsWith('image/') && !ct.startsWith('video/') && !ct.startsWith('audio/')) {
        res.setHeader('Content-Disposition', `attachment; filename="line-${messageId}"`);
      }

      // Forward upstream 206 directly
      const upstreamContentRange = upstream.headers.get('content-range');
      if (upstream.status === 206 && upstreamContentRange) {
        res.status(206);
        res.setHeader('Content-Range', upstreamContentRange);
        res.setHeader('Content-Length', String(buf.length));
        res.send(buf);
        return;
      }

      // Manually satisfy Range request on 200 buffer so iOS Safari <video> plays smoothly
      if (validRange && buf.length > 0 && (ct.startsWith('video/') || ct.startsWith('audio/'))) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(validRange);
        if (match) {
          const total = buf.length;
          let start = match[1] ? Number(match[1]) : 0;
          let end = match[2] ? Number(match[2]) : total - 1;
          if (!match[1] && match[2]) {
            // Suffix range: bytes=-N
            const suffixLen = Number(match[2]);
            start = Math.max(0, total - suffixLen);
            end = total - 1;
          }
          if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start < total) {
            end = Math.min(end, total - 1);
            if (end >= start) {
              const slice = buf.subarray(start, end + 1);
              res.status(206);
              res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
              res.setHeader('Content-Length', String(slice.length));
              res.send(slice);
              return;
            }
          }
          res.status(416);
          res.setHeader('Content-Range', `bytes */${total}`);
          res.end();
          return;
        }
      }

      res.setHeader('Content-Length', String(buf.length));
      res.send(buf);
    } catch {
      res.status(404).end();
    }
  });

  // Strict avatar proxy exclusively for profile.line-scdn.net
  app.get('/api/line/avatar', async (req: Request, res: Response) => {
    const rawPath = String(req.query.path || '').trim();
    if (!rawPath || !rawPath.startsWith('/') || rawPath.includes('..') || !/^\/[A-Za-z0-9_./-]+$/.test(rawPath)) {
      res.status(400).end();
      return;
    }
    try {
      const targetUrl = `https://profile.line-scdn.net${rawPath}/preview`;
      const upstream = await fetch(targetUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!upstream.ok) {
        res.status(404).end();
        return;
      }
      const ct = upstream.headers.get('content-type') || 'image/jpeg';
      if (!ct.startsWith('image/')) {
        res.status(415).end();
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buf);
    } catch {
      res.status(404).end();
    }
  });

  // Strict OpenChat (Square) icon proxy exclusively for obs.line-scdn.net
  app.get('/api/line/obs-avatar', async (req: Request, res: Response) => {
    const hash = String(req.query.hash || '').trim();
    if (!hash || !/^[A-Za-z0-9_-]{8,140}$/.test(hash)) {
      res.status(400).end();
      return;
    }
    try {
      const targetUrl = `https://obs.line-scdn.net/${encodeURIComponent(hash)}/preview`;
      const upstream = await fetch(targetUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!upstream.ok) {
        res.status(404).end();
        return;
      }
      const ct = upstream.headers.get('content-type') || 'image/jpeg';
      if (!ct.startsWith('image/')) {
        res.status(415).end();
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buf);
    } catch {
      res.status(404).end();
    }
  });

  // Profile detail endpoint (self or other user)
  app.get('/api/line/profile/detail', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが無効です。再ログインしてください。' });
      return;
    }
    const rawMid = String(req.query.mid || '').trim();
    const fallbackName = String(req.query.name || '').trim().slice(0, 80);
    const rawFallbackPic = String(req.query.pictureUrl || '').trim();
    const fallbackPic =
      rawFallbackPic.startsWith('/api/line/avatar?') ||
      rawFallbackPic.startsWith('/api/line/obs-avatar?')
        ? rawFallbackPic
        : '';

    const isSelf = !rawMid || rawMid === sess.profile.mid;
    if (!isSelf && !/^[A-Za-z0-9_-]{8,80}$/.test(rawMid)) {
      res.status(400).json({ error: '無効なユーザーIDです。' });
      return;
    }

    if (isSelf) {
      try {
        const p = (await sess.client.base.talk.getProfile()) as unknown as Record<string, unknown>;
        const displayName = nonEmptyString(p.displayName) || sess.profile.displayName;
        const statusMessage = typeof p.statusMessage === 'string' ? p.statusMessage : sess.profile.statusMessage;
        const picturePath = nonEmptyString(p.picturePath) || sess.profile.picturePath;
        const pictureUrl = makeAvatarProxyUrl(picturePath) || sess.profile.pictureUrl;
        const userid = nonEmptyString(p.userid);
        const phone = nonEmptyString(p.phone);
        const rawCover = nonEmptyString(p.homeId || p.coverId || p.backgroundImageUrl);
        let coverUrl = '';
        if (rawCover && /^[A-Za-z0-9_-]{8,140}$/.test(rawCover)) {
          coverUrl = makeObsAvatarProxyUrl(rawCover);
        } else if (rawCover.startsWith('https://obs.line-scdn.net/')) {
          const m = rawCover.match(/^https:\/\/obs\.line-scdn\.net\/([A-Za-z0-9_-]{8,140})/);
          if (m) coverUrl = makeObsAvatarProxyUrl(m[1]);
        }

        let birthday = '';
        try {
          const ext = (await sess.client.base.talk.getExtendedProfile({
            syncReason: 'AUTO_REPAIR',
          })) as unknown as Record<string, unknown>;
          const bRec = asRecord(ext?.birthday);
          const yr = nonEmptyString(bRec?.year);
          const day = nonEmptyString(bRec?.day);
          if (yr && day && day.length >= 4) {
            const mo = Number(day.slice(0, 2));
            const da = Number(day.slice(2, 4));
            if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
              birthday = `${yr}年${mo}月${da}日`;
            }
          } else if (day && day.length >= 4) {
            const mo = Number(day.slice(0, 2));
            const da = Number(day.slice(2, 4));
            if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
              birthday = `${mo}月${da}日`;
            }
          }
        } catch {
          // Extended profile optional
        }

        sess.profile = {
          mid: sess.profile.mid,
          displayName,
          statusMessage,
          picturePath,
          pictureUrl,
        };
        if (sess.profile.mid) {
          sess.userCache.set(sess.profile.mid, {
            mid: sess.profile.mid,
            displayName,
            statusMessage,
            pictureUrl,
          });
        }

        res.json({
          mid: sess.profile.mid,
          displayName,
          statusMessage,
          pictureUrl,
          coverUrl,
          userid,
          phone: phone ? '登録済み' : '未登録',
          birthday,
          isSelf: true,
        });
      } catch {
        res.json({
          mid: sess.profile.mid,
          displayName: sess.profile.displayName,
          statusMessage: sess.profile.statusMessage,
          pictureUrl: sess.profile.pictureUrl,
          coverUrl: '',
          userid: '',
          phone: '登録済み',
          birthday: '',
          isSelf: true,
        });
      }
      return;
    }

    // OpenChat member profile (p... mid)
    if (rawMid.startsWith('p')) {
      const cached = sess.userCache.get(rawMid);
      res.json({
        mid: rawMid,
        displayName: cached?.displayName || fallbackName || 'メンバー',
        statusMessage: cached?.statusMessage || '',
        pictureUrl: cached?.pictureUrl || fallbackPic || '',
        coverUrl: '',
        isSelf: false,
        isSquareMember: true,
      });
      return;
    }

    // Regular LINE user profile (u... mid)
    let displayName = fallbackName;
    let statusMessage = '';
    let pictureUrl = fallbackPic;
    let coverUrl = '';

    const cached = sess.userCache.get(rawMid);
    if (cached) {
      displayName = cached.displayName || displayName;
      statusMessage = cached.statusMessage || statusMessage;
      pictureUrl = cached.pictureUrl || pictureUrl;
    }

    try {
      const resV2 = (await sess.client.base.talk.getContactsV2({
        mids: [rawMid],
      })) as unknown as Record<string, unknown>;
      const contacts = asRecord(resV2?.contacts) || {};
      const entry = asRecord(contacts[rawMid]);
      const parsed = extractContactFields(entry, rawMid);
      if (parsed.displayName) displayName = parsed.displayName;
      if (parsed.statusMessage) statusMessage = parsed.statusMessage;
      if (parsed.pictureUrl) pictureUrl = parsed.pictureUrl;
    } catch {
      // Fallback to hydrateContactsByMids
      await hydrateContactsByMids(sess, [rawMid]);
      const refreshed = sess.userCache.get(rawMid);
      if (refreshed) {
        displayName = refreshed.displayName || displayName;
        statusMessage = refreshed.statusMessage || statusMessage;
        pictureUrl = refreshed.pictureUrl || pictureUrl;
      }
    }

    try {
      const tp = (await sess.client.base.relation.getTargetProfiles({
        request: {
          targetUsers: [{ targetUserMid: rawMid }],
          syncReason: 'AUTO_REPAIR',
        },
      })) as unknown as Record<string, unknown>;
      const list = Array.isArray(tp?.targetProfiles) ? tp.targetProfiles : [];
      for (const item of list) {
        const rec = asRecord(item);
        if (!rec) continue;
        const pRec = asRecord(rec.profile) || rec;
        const dn = nonEmptyString(pRec.displayName);
        const sm = nonEmptyString(pRec.statusMessage);
        const pp = makeAvatarProxyUrl(pRec.picturePath);
        const rawCover = nonEmptyString(pRec.homeId || pRec.coverId);
        if (dn) displayName = dn;
        if (sm) statusMessage = sm;
        if (pp) pictureUrl = pp;
        if (rawCover && /^[A-Za-z0-9_-]{8,140}$/.test(rawCover)) {
          coverUrl = makeObsAvatarProxyUrl(rawCover);
        }
      }
    } catch {
      // Optional enrichment
    }

    if (displayName) {
      sess.userCache.set(rawMid, {
        mid: rawMid,
        displayName,
        statusMessage,
        pictureUrl,
      });
    }

    res.json({
      mid: rawMid,
      displayName: displayName || rawMid.slice(0, 8),
      statusMessage,
      pictureUrl,
      coverUrl,
      isSelf: false,
      isSquareMember: false,
    });
  });

  // Update own displayName / statusMessage
  app.post('/api/line/profile/update', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが無効です。再ログインしてください。' });
      return;
    }
    const body = asRecord(req.body) || {};
    const hasName = typeof body.displayName === 'string';
    const hasStatus = typeof body.statusMessage === 'string';
    if (!hasName && !hasStatus) {
      res.status(400).json({ error: '変更内容を入力してください。' });
      return;
    }

    const attrs: Record<string, { value: string; meta?: Record<string, string> }> = {};
    let nextName = sess.profile.displayName;
    let nextStatus = sess.profile.statusMessage;
    if (hasName) {
      const cleaned = String(body.displayName).trim().slice(0, 40);
      if (!cleaned) {
        res.status(400).json({ error: '名前を入力してください。' });
        return;
      }
      attrs['2'] = { value: cleaned }; // ProfileAttribute.DISPLAY_NAME
      nextName = cleaned;
    }
    if (hasStatus) {
      const cleaned = String(body.statusMessage).trim().slice(0, 500);
      attrs['16'] = { value: cleaned }; // ProfileAttribute.STATUS_MESSAGE
      nextStatus = cleaned;
    }

    try {
      await sess.client.base.talk.updateProfileAttributes({
        reqSeq: 0,
        request: {
          profileAttributes: attrs as never,
        },
      });
      sess.profile = {
        ...sess.profile,
        displayName: nextName,
        statusMessage: nextStatus,
      };
      if (sess.profile.mid) {
        sess.userCache.set(sess.profile.mid, {
          mid: sess.profile.mid,
          displayName: nextName,
          statusMessage: nextStatus,
          pictureUrl: sess.profile.pictureUrl,
        });
      }
      res.json({ ok: true, profile: sess.profile });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Generate or fetch own LINE friend-add QR code ticket
  app.get('/api/line/profile/qr', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが無効です。再ログインしてください。' });
      return;
    }
    const forceRefresh = String(req.query.refresh || '') === '1';
    if (
      !forceRefresh &&
      sess.cachedQrTicket &&
      Date.now() - sess.cachedQrTicket.generatedAt < 10 * 60 * 1000
    ) {
      res.json(sess.cachedQrTicket);
      return;
    }

    try {
      const expirationTime = BigInt(Math.floor(Date.now() / 1000) + 86400 * 30);
      const ticketRes = (await sess.client.base.talk.generateUserTicket({
        expirationTime,
        maxUseCount: 100,
      })) as unknown as Record<string, unknown>;
      const ticketId = nonEmptyString(ticketRes?.id || ticketRes?.ticket);
      const rawUrl = nonEmptyString(ticketRes?.url);
      const ticketUrl =
        rawUrl && /^https:\/\/line\.me\//.test(rawUrl)
          ? rawUrl
          : ticketId
            ? `https://line.me/ti/p/${encodeURIComponent(ticketId)}`
            : '';
      if (!ticketUrl) {
        throw new Error('QRチケットの取得に失敗しました。');
      }
      const qrDataUrl = await QRCode.toDataURL(ticketUrl, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#FFFFFF' },
      });
      const payload = { ticketUrl, qrDataUrl, generatedAt: Date.now() };
      sess.cachedQrTicket = payload;
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Room info (members + invite URL for Group, OpenChat, or 1:1)
  app.get('/api/line/room/info', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが無効です。再ログインしてください。' });
      return;
    }
    const to = String(req.query.to || '').trim();
    if (!to || !/^[A-Za-z0-9_-]{8,80}$/.test(to)) {
      res.status(400).json({ error: '無効なトークIDです。' });
      return;
    }

    const members: Array<{
      mid: string;
      displayName: string;
      pictureUrl: string;
      statusMessage?: string;
      isSelf?: boolean;
      role?: string;
    }> = [];
    let inviteUrl = '';
    let memberCount = 0;

    if (isSquareMid(to)) {
      try {
        const memRes = (await sess.client.base.square.getSquareChatMembers({
          squareChatMid: to,
          limit: 100,
        })) as unknown as Record<string, unknown>;
        const list = Array.isArray(memRes?.squareChatMembers) ? memRes.squareChatMembers : [];
        const myMemMid = sess.squareMyMemberMids.get(to) || '';
        for (const raw of list) {
          const m = asRecord(raw);
          if (!m) continue;
          const mMid = nonEmptyString(m.squareMemberMid);
          const dn = nonEmptyString(m.displayName) || 'メンバー';
          const pic = makeObsAvatarProxyUrl(m.profileImageObsHash);
          const role = nonEmptyString(m.role);
          if (mMid) {
            sess.userCache.set(mMid, {
              mid: mMid,
              displayName: dn,
              statusMessage: '',
              pictureUrl: pic,
            });
            members.push({
              mid: mMid,
              displayName: dn,
              pictureUrl: pic,
              isSelf: Boolean(myMemMid && mMid === myMemMid),
              role: role === 'ADMIN' ? '管理者' : role === 'CO_ADMIN' ? '共同管理者' : undefined,
            });
          }
        }
        memberCount = members.length;
      } catch {
        // ignore
      }
      try {
        const inv = (await sess.client.base.square.getInvitationTicketUrl({
          request: { mid: to },
        })) as unknown as Record<string, unknown>;
        const u = nonEmptyString(inv?.invitationURL);
        if (u && /^https:\/\//.test(u)) inviteUrl = u;
      } catch {
        // ignore
      }
      res.json({ mid: to, type: 'square', memberCount, members, inviteUrl });
      return;
    }

    if (to.startsWith('u')) {
      const partner = sess.userCache.get(to);
      if (to !== sess.profile.mid) {
        members.push({
          mid: to,
          displayName: partner?.displayName || to.slice(0, 8),
          pictureUrl: partner?.pictureUrl || '',
          statusMessage: partner?.statusMessage || '',
          isSelf: false,
        });
      }
      members.push({
        mid: sess.profile.mid,
        displayName: sess.profile.displayName,
        pictureUrl: sess.profile.pictureUrl,
        statusMessage: sess.profile.statusMessage,
        isSelf: true,
      });
      res.json({ mid: to, type: 'direct', memberCount: members.length, members, inviteUrl: '' });
      return;
    }

    // Group chat (c... / r...)
    try {
      const chatsRes = (await sess.client.base.talk.getChats({
        chatMids: [to],
        withMembers: true,
        withInvitees: false,
      })) as unknown as Record<string, unknown>;
      const chatsArr = Array.isArray(chatsRes?.chats) ? chatsRes.chats : [];
      const chat = asRecord(chatsArr[0]);
      const extra = asRecord(chat?.extra);
      const groupExtra = asRecord(extra?.groupExtra);
      const memberMidsMap = asRecord(groupExtra?.memberMids) || {};
      const mids = Object.keys(memberMidsMap).filter((m) => /^[A-Za-z0-9_-]{8,80}$/.test(m));
      const unknown = mids.filter((m) => !sess.userCache.get(m)?.displayName);
      if (unknown.length > 0) {
        await hydrateContactsByMids(sess, unknown.slice(0, 100));
      }
      for (const m of mids.slice(0, 100)) {
        const cached = sess.userCache.get(m);
        members.push({
          mid: m,
          displayName: cached?.displayName || m.slice(0, 8),
          pictureUrl: cached?.pictureUrl || '',
          statusMessage: cached?.statusMessage || '',
          isSelf: m === sess.profile.mid,
        });
      }
      memberCount = mids.length || members.length;
      const ticket = nonEmptyString(groupExtra?.invitationTicket);
      if (ticket) {
        inviteUrl = `https://line.me/ti/g/${encodeURIComponent(ticket)}`;
      }
    } catch {
      // ignore
    }
    res.json({ mid: to, type: 'group', memberCount, members, inviteUrl });
  });

  // Room actions: mute, unmute, block, leave
  app.post('/api/line/room/action', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが無効です。再ログインしてください。' });
      return;
    }
    const body = asRecord(req.body) || {};
    const to = String(body.to || '').trim();
    const action = String(body.action || '').trim();
    if (!to || !/^[A-Za-z0-9_-]{8,80}$/.test(to)) {
      res.status(400).json({ error: '無効なトークIDです。' });
      return;
    }
    if (!['mute', 'unmute', 'block', 'leave'].includes(action)) {
      res.status(400).json({ error: '無効な操作です。' });
      return;
    }

    try {
      if (action === 'mute' || action === 'unmute') {
        const enablement = action === 'unmute';
        if (isSquareMid(to)) {
          // Best-effort local preference response (Square mute uses updateSquareChatMember)
          res.json({ ok: true, muted: !enablement });
          return;
        }
        const midType = to.startsWith('u') ? 'USER' : to.startsWith('r') ? 'ROOM' : 'GROUP';
        await sess.client.base.talk.setNotificationsEnabled({
          reqSeq: 0,
          type: midType,
          target: to,
          enablement,
        });
        res.json({ ok: true, muted: !enablement });
        return;
      }

      if (action === 'block') {
        if (!to.startsWith('u') || to === sess.profile.mid) {
          res.status(400).json({ error: 'この相手はブロックできません。' });
          return;
        }
        await sess.client.base.talk.blockContact({ reqSeq: 0, id: to });
        res.json({ ok: true });
        return;
      }

      if (action === 'leave') {
        if (isSquareMid(to)) {
          await sess.client.base.square.leaveSquareChat({
            request: {
              squareChatMid: to,
              sayGoodbye: false,
              squareChatMemberRevision: 0n,
            },
          });
          sess.squareMessageCache.delete(to);
          res.json({ ok: true });
          return;
        }
        if (to.startsWith('u')) {
          res.status(400).json({ error: '1対1トークは退会できません。' });
          return;
        }
        await sess.client.base.talk.deleteSelfFromChat({
          request: {
            reqSeq: 0,
            chatMid: to,
          },
        });
        res.json({ ok: true });
      }
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Send real LINE location message
  app.post('/api/line/messages/location', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const title = String(req.body?.title || '位置情報').trim().slice(0, 100);
    const address = String(req.body?.address || '').trim().slice(0, 200);
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);
    if (!isValidMid(to) || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      res.status(400).json({ error: '正しい送信先と座標を指定してください。' });
      return;
    }
    const text = `📍 ${title}${address ? `\n${address}` : ''}\nhttps://maps.google.com/?q=${latitude},${longitude}`;
    try {
      if (isSquareMid(to)) {
        await sess.client.base.square.sendMessage({
          squareChatMid: to,
          text,
          contentType: 'LOCATION' as never,
          location: { title, address: address || title, latitude, longitude, provider: 'GOOGLE' },
        } as never);
      } else {
        await sess.client.base.talk.sendMessage({
          to,
          text: '',
          contentType: 'LOCATION' as never,
          location: { title, address: address || title, latitude, longitude, provider: 'GOOGLE' },
        } as never);
      }
      res.json({
        ok: true,
        message: {
          id: `loc-${Date.now()}`,
          from: sess.profile.mid,
          text,
          contentType: 'LOCATION',
          kind: 'location',
          createdTime: Date.now(),
          isMyMessage: true,
        } satisfies FormattedLineMessage,
      });
    } catch {
      // Fallback to linkified text message if room blocks rich LOCATION payload
      try {
        if (isSquareMid(to)) {
          await sess.client.base.square.sendMessage({ squareChatMid: to, text });
        } else {
          await sess.client.base.talk.sendMessage({ to, text, e2ee: true });
        }
        res.json({
          ok: true,
          message: {
            id: `loc-${Date.now()}`,
            from: sess.profile.mid,
            text,
            contentType: 'NONE',
            kind: 'text',
            createdTime: Date.now(),
            isMyMessage: true,
          } satisfies FormattedLineMessage,
        });
      } catch (err2) {
        res.status(500).json({ error: formatLineError(err2) });
      }
    }
  });

  // Send contact card message
  app.post('/api/line/messages/contact', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const contactMid = String(req.body?.contactMid || '').trim();
    const contactName = String(req.body?.contactName || '').trim().slice(0, 80);
    if (!isValidMid(to) || !contactMid.startsWith('u')) {
      res.status(400).json({ error: '送信先または連絡先が正しくありません。' });
      return;
    }
    try {
      if (isSquareMid(to)) {
        const text = `👤 連絡先: ${contactName || contactMid.slice(0, 8)}`;
        await sess.client.base.square.sendMessage({ squareChatMid: to, text });
        res.json({
          ok: true,
          message: {
            id: `ct-${Date.now()}`,
            from: sess.profile.mid,
            text,
            contentType: 'NONE',
            kind: 'text',
            createdTime: Date.now(),
            isMyMessage: true,
          } satisfies FormattedLineMessage,
        });
        return;
      }
      await sess.client.base.talk.sendMessage({
        to,
        text: '',
        contentType: 'CONTACT' as never,
        contentMetadata: { mid: contactMid, displayName: contactName || contactMid.slice(0, 8) },
      } as never);
      res.json({
        ok: true,
        message: {
          id: `ct-${Date.now()}`,
          from: sess.profile.mid,
          text: `👤 連絡先: ${contactName || contactMid.slice(0, 8)}`,
          contentType: 'CONTACT',
          kind: 'text',
          createdTime: Date.now(),
          isMyMessage: true,
        } satisfies FormattedLineMessage,
      });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Mark all chats read
  app.post('/api/line/chats/mark-all-read', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const midsRaw = Array.isArray(req.body?.mids) ? req.body.mids : [];
    const mids = midsRaw
      .map((x: unknown) => String(x || '').trim())
      .filter((x: string) => isValidMid(x))
      .slice(0, 50);
    const lastIdsRaw = asRecord(req.body?.lastMessageIds) || {};
    await Promise.allSettled(
      mids.map(async (mid: string) => {
        if (isSquareMid(mid)) {
          await sess.client.base.square.markChatsAsRead({
            request: { chatMids: [mid] },
          } as never);
        } else {
          let lastMessageId = nonEmptyString(lastIdsRaw[mid]);
          if (!lastMessageId) {
            try {
              const recent = (await sess.client.base.talk.getRecentMessagesV2({
                chatMid: mid,
                messageBoxCount: 1,
              } as never)) as unknown as unknown[];
              const first = Array.isArray(recent) ? asRecord(recent[0]) : null;
              lastMessageId = nonEmptyString(first?.id);
            } catch {
              // ignore lookup failure
            }
          }
          if (lastMessageId) {
            await sess.client.base.talk.sendChatChecked({
              seq: 0,
              chatMid: mid,
              lastMessageId,
              sessionId: 1,
            } as never);
          }
        }
      }),
    );
    res.json({ ok: true, count: mids.length });
  });

  // Room announcements (GET & POST)
  app.get('/api/line/room/announcements', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.query.to || '').trim();
    if (!isValidMid(to)) {
      res.status(400).json({ error: '無効なトークIDです。' });
      return;
    }
    try {
      const items: Array<{ id: string; text: string; createdTime: number }> = [];
      if (isSquareMid(to)) {
        const resAnn = (await sess.client.base.square.getSquareChatAnnouncements({
          getSquareChatAnnouncementsRequest: { squareChatMid: to },
        } as never)) as unknown as Record<string, unknown>;
        const arr = Array.isArray(resAnn?.announcements) ? resAnn.announcements : [];
        for (const a of arr) {
          const rec = asRecord(a);
          const content = asRecord(rec?.contents);
          const textContent = asRecord(content?.textMessageAnnouncementContents);
          const t = nonEmptyString(textContent?.text);
          if (t) {
            items.push({
              id: String(rec?.announcementSeq || items.length),
              text: t,
              createdTime: extractBigIntNumber(rec?.createdAt) || Date.now(),
            });
          }
        }
      } else {
        const resAnn = (await sess.client.base.talk.getChatRoomAnnouncements({
          chatRoomMid: to,
        } as never)) as unknown as unknown[];
        const arr = Array.isArray(resAnn) ? resAnn : [];
        for (const a of arr) {
          const rec = asRecord(a);
          const content = asRecord(rec?.contents);
          const t = nonEmptyString(content?.text);
          if (t) {
            items.push({
              id: String(rec?.announcementSeq || items.length),
              text: t,
              createdTime: extractBigIntNumber(rec?.createdTime) || Date.now(),
            });
          }
        }
      }
      res.json({ announcements: items });
    } catch {
      res.json({ announcements: [] });
    }
  });

  app.post('/api/line/room/announcements', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const text = String(req.body?.text || '').trim().slice(0, 500);
    if (!isValidMid(to) || !text) {
      res.status(400).json({ error: 'トークIDと内容を入力してください。' });
      return;
    }
    try {
      if (isSquareMid(to)) {
        const msgId = String(req.body?.messageId || '').trim();
        if (!msgId) {
          res.json({ ok: true, localOnly: true });
          return;
        }
        await sess.client.base.square.createSquareChatAnnouncement({
          squareChatMid: to,
          text,
          messageId: msgId,
          senderMid: sess.squareMyMemberMids.get(to) || sess.profile.mid,
          createdAt: Date.now(),
        } as never);
      } else {
        await sess.client.base.talk.createChatRoomAnnouncement({
          reqSeq: 0,
          chatRoomMid: to,
          type: 'MESSAGE',
          contents: { displayFields: 1, text },
        } as never);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Group chat management: create, rename, invite, kick
  app.post('/api/line/group/create', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const name = String(req.body?.name || '').trim().slice(0, 50);
    const memberMidsRaw = Array.isArray(req.body?.memberMids) ? req.body.memberMids : [];
    const targetUserMids = memberMidsRaw
      .map((x: unknown) => String(x || '').trim())
      .filter((x: string) => x.startsWith('u') && isValidMid(x) && x !== sess.profile.mid)
      .slice(0, 100);
    if (!name) {
      res.status(400).json({ error: 'グループ名を入力してください。' });
      return;
    }
    try {
      const created = (await sess.client.base.talk.createChat({
        request: {
          reqSeq: 0,
          type: 'GROUP',
          name,
          targetUserMids,
        },
      } as never)) as unknown as Record<string, unknown>;
      const chat = asRecord(created?.chat) || created;
      res.json({
        ok: true,
        chatMid: nonEmptyString(chat?.chatMid),
        name: nonEmptyString(chat?.chatName) || name,
      });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  app.post('/api/line/group/update', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const name = String(req.body?.name || '').trim().slice(0, 50);
    if (!isValidMid(to) || !name) {
      res.status(400).json({ error: 'グループIDと名前を入力してください。' });
      return;
    }
    try {
      await sess.client.base.talk.updateChat({
        request: {
          reqSeq: 0,
          chat: { chatMid: to, chatName: name, type: 'GROUP' },
          updatedAttribute: 'NAME',
        },
      } as never);
      res.json({ ok: true, name });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  app.post('/api/line/group/invite', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const memberMidsRaw = Array.isArray(req.body?.memberMids) ? req.body.memberMids : [];
    const targetUserMids = memberMidsRaw
      .map((x: unknown) => String(x || '').trim())
      .filter((x: string) => x.startsWith('u') && isValidMid(x))
      .slice(0, 50);
    if (!isValidMid(to) || targetUserMids.length === 0) {
      res.status(400).json({ error: '招待する相手を選んでください。' });
      return;
    }
    try {
      await sess.client.base.talk.inviteIntoChat({
        chatMid: to,
        targetUserMids,
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  app.post('/api/line/group/kick', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const targetMid = String(req.body?.targetMid || '').trim();
    if (!isValidMid(to) || !targetMid.startsWith('u')) {
      res.status(400).json({ error: '無効なパラメータです。' });
      return;
    }
    try {
      await sess.client.base.talk.deleteOtherFromChat({
        request: {
          reqSeq: 0,
          chatMid: to,
          targetUserMids: [targetMid],
        },
      } as never);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // OpenChat (Square) search, join, create
  app.get('/api/line/square/search', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const query = String(req.query.q || '').trim().slice(0, 80);
    if (!query) {
      res.json({ squares: [] });
      return;
    }
    try {
      const sRes = (await sess.client.base.square.searchSquares({
        request: { query, limit: 20 },
      } as never)) as unknown as Record<string, unknown>;
      const list = Array.isArray(sRes?.squares) ? sRes.squares : [];
      const squares = list.map((raw) => {
        const sq = asRecord(raw) || {};
        return {
          mid: nonEmptyString(sq.mid),
          name: nonEmptyString(sq.name) || 'オープンチャット',
          desc: nonEmptyString(sq.desc),
          pictureUrl: makeObsAvatarProxyUrl(sq.profileImageObsHash),
          memberCount: Number(asRecord(sq.status)?.memberCount || 0) || undefined,
        };
      }).filter((x) => x.mid);
      res.json({ squares });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  app.post('/api/line/square/join', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const squareMid = String(req.body?.squareMid || '').trim();
    const displayName = String(req.body?.displayName || sess.profile.displayName || '参加者').trim().slice(0, 20);
    const joinMessage = String(req.body?.joinMessage || '').trim().slice(0, 100);
    const passCode = String(req.body?.passCode || '').trim().slice(0, 20);
    if (!squareMid || !isValidMid(squareMid)) {
      res.status(400).json({ error: 'オープンチャットIDが正しくありません。' });
      return;
    }
    try {
      await sess.client.base.square.joinSquare({
        squareMid,
        displayName,
        ableToReceiveMessage: true,
        joinMessage: joinMessage || undefined,
        passCode: passCode || undefined,
      } as never);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  app.post('/api/line/square/create', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const squareName = String(req.body?.name || '').trim().slice(0, 50);
    const description = String(req.body?.description || '').trim().slice(0, 200);
    const displayName = String(req.body?.displayName || sess.profile.displayName || '管理者').trim().slice(0, 20);
    const searchable = req.body?.searchable !== false;
    if (!squareName) {
      res.status(400).json({ error: 'オープンチャット名を入力してください。' });
      return;
    }
    try {
      const created = (await sess.client.base.square.createSquare({
        squareName,
        description,
        displayName,
        searchable,
        categoryId: 1,
        squareJoinMethodType: 'NONE',
      } as never)) as unknown as Record<string, unknown>;
      res.json({
        ok: true,
        squareMid: nonEmptyString(asRecord(created?.square)?.mid),
      });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Friend search (ID / phone / QR ticket), add, recommendations, requests, blocked, unblock
  app.get('/api/line/friends/search', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const type = String(req.query.type || 'id').trim();
    const q = String(req.query.q || '').trim().slice(0, 120);
    if (!q) {
      res.status(400).json({ error: '検索ワードを入力してください。' });
      return;
    }
    try {
      let raw: unknown = null;
      if (type === 'id') {
        raw = await sess.client.base.talk.findContactByUserid({ searchId: q } as never);
      } else if (type === 'phone') {
        const resMap = (await sess.client.base.talk.findContactsByPhone({ phones: [q] } as never)) as unknown as Record<string, unknown>;
        const firstKey = Object.keys(resMap || {})[0];
        raw = firstKey ? resMap[firstKey] : null;
      } else if (type === 'ticket') {
        const ticketMatch = q.match(/line\.me\/ti\/p\/([A-Za-z0-9_~-]+)/);
        const ticketId = ticketMatch ? ticketMatch[1] : q;
        raw = await sess.client.base.talk.findContactByUserTicket({ ticketIdWithTag: ticketId } as never);
      } else {
        res.status(400).json({ error: '無効な検索種別です。' });
        return;
      }
      if (!raw) {
        res.json({ user: null });
        return;
      }
      const parsed = extractContactFields(raw);
      if (!parsed.mid) {
        res.json({ user: null });
        return;
      }
      res.json({ user: parsed });
    } catch {
      res.json({ user: null });
    }
  });

  app.post('/api/line/friends/add', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const mid = String(req.body?.mid || '').trim();
    if (!mid.startsWith('u') || !isValidMid(mid)) {
      res.status(400).json({ error: '無効なユーザーIDです。' });
      return;
    }
    try {
      await sess.client.base.relation.addFriendByMid({
        mid,
        reference: '{"screen":"friendAdd:idSearch","spec":"native"}',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  app.get('/api/line/friends/recommendations', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    try {
      const ids = (await sess.client.base.talk.getRecommendationIds({
        syncReason: 'AUTO_REPAIR',
      } as never)) as unknown as string[];
      const mids = Array.isArray(ids) ? ids.filter((m) => typeof m === 'string' && m.startsWith('u')).slice(0, 30) : [];
      if (mids.length > 0) await hydrateContactsByMids(sess, mids);
      const users = mids.map((m) => sess.userCache.get(m) || { mid: m, displayName: m.slice(0, 8), statusMessage: '', pictureUrl: '' });
      res.json({ users });
    } catch {
      res.json({ users: [] });
    }
  });

  app.get('/api/line/friends/blocked', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    try {
      const ids = (await sess.client.base.talk.getBlockedContactIds({
        syncReason: 'AUTO_REPAIR',
      } as never)) as unknown as string[];
      const mids = Array.isArray(ids) ? ids.filter((m) => typeof m === 'string' && m.startsWith('u')).slice(0, 100) : [];
      if (mids.length > 0) await hydrateContactsByMids(sess, mids);
      const users = mids.map((m) => sess.userCache.get(m) || { mid: m, displayName: m.slice(0, 8), statusMessage: '', pictureUrl: '' });
      res.json({ users });
    } catch {
      res.json({ users: [] });
    }
  });

  app.post('/api/line/friends/unblock', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const mid = String(req.body?.mid || '').trim();
    if (!mid.startsWith('u') || !isValidMid(mid)) {
      res.status(400).json({ error: '無効なユーザーIDです。' });
      return;
    }
    try {
      await sess.client.base.talk.unblockContact({ reqSeq: 0, id: mid } as never);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Update LINE ID
  app.post('/api/line/profile/userid', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const userid = String(req.body?.userid || '').trim();
    if (!/^[A-Za-z0-9._-]{4,20}$/.test(userid)) {
      res.status(400).json({ error: 'LINE IDは4〜20文字の半角英数字・.・_・-で入力してください。' });
      return;
    }
    try {
      await sess.client.base.talk.registerUserid({ reqSeq: 0, searchId: userid } as never);
      res.json({ ok: true, userid });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });
}
