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
  expiresAt: number;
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
  stickerUrl?: string;
  mediaUrl?: string;
  downloadUrl?: string;
  fileName?: string;
  fileSize?: number;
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

function makeMediaProxyUrl(sessionId: string, messageId: string, preview = false): string {
  if (!/^\d{4,32}$/.test(messageId)) return '';
  const qs = new URLSearchParams({ session: sessionId, id: messageId });
  if (preview) qs.set('preview', '1');
  return `/api/line/media?${qs.toString()}`;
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
  return Boolean(mid && mid.length <= 64 && /^[ucrm][0-9a-f]{16,40}$/i.test(mid));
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
  if (val && typeof val === 'object' && 'toNumber' in val) {
    try {
      const n = (val as { toNumber: () => number }).toNumber();
      if (Number.isFinite(n)) return n;
    } catch {
      return 0;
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
): Promise<FormattedLineMessage | null> {
  let msg = rawMsg;
  const meta0 = asRecord(msg.contentMetadata) || {};
  const chunks = Array.isArray(msg.chunks) ? msg.chunks : [];
  const hasE2EE = Boolean(meta0.e2eeVersion || chunks.length > 0);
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
  const isMyMessage = Boolean(sess.profile.mid && from === sess.profile.mid);

  // Skip raw POSTNOTIFICATION noise from talk timeline
  if (ct === 'POSTNOTIFICATION' || (rawText.trim() === 'POSTNOTIFICATION' && ct !== 'NONE')) {
    if (skipSystemNoise) return null;
  }

  const sender = from ? sess.userCache.get(from) : undefined;
  const base: FormattedLineMessage = {
    id,
    from,
    senderName: sender?.displayName || undefined,
    senderPictureUrl: sender?.pictureUrl || undefined,
    text: rawText,
    contentType: ct,
    kind: 'text',
    createdTime,
    isMyMessage,
  };

  if (ct === 'POSTNOTIFICATION') {
    return { ...base, kind: 'system', text: '[ノート・投稿通知]' };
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
  if (ct === 'STICKER') {
    const stkId = String(meta.STKID || '').trim();
    const stickerUrl = /^\d{1,16}$/.test(stkId)
      ? `https://stickershop.line-scdn.net/stickershop/v1/sticker/${stkId}/android/sticker.png`
      : undefined;
    return { ...base, kind: 'sticker', text: rawText || '[スタンプ]', stickerUrl };
  }
  if (ct === 'IMAGE') {
    const mediaUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, true) : undefined;
    const downloadUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, false) : undefined;
    return { ...base, kind: 'image', text: rawText || '[画像]', mediaUrl, downloadUrl };
  }
  if (ct === 'VIDEO') {
    const mediaUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, true) : undefined;
    const downloadUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, false) : undefined;
    return { ...base, kind: 'video', text: rawText || '[動画]', mediaUrl, downloadUrl };
  }
  if (ct === 'AUDIO') {
    const downloadUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, false) : undefined;
    return { ...base, kind: 'audio', text: rawText || '[音声メッセージ]', downloadUrl };
  }
  if (ct === 'FILE') {
    const fileName = sanitizeFileName(String(meta.FILE_NAME || meta.name || ''), '添付ファイル');
    const fileSize = Number(meta.FILE_SIZE || meta.size || 0) || undefined;
    const downloadUrl = isValidMessageId(id) ? makeMediaProxyUrl(sess.id, id, false) : undefined;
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
  if (ct === 'LINK' || ct === 'FLEX' || ct === 'RICH') {
    const alt = String(meta.ALT_TEXT || meta.altText || rawText || '');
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
  return { ...base, kind: 'text', text: '[非対応メッセージ]' };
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
          type: 'group' | 'direct';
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

      const rawBoxes: Array<Record<string, unknown>> = [];
      let maxChatId: string | undefined;
      for (let page = 0; page < 3; page++) {
        try {
          const boxesRes = await sess.client.base.talk.getMessageBoxes({
            messageBoxListRequest: {
              ...(maxChatId ? { maxChatId } : {}),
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
          : extractBigIntNumber(box.lastModifiedTime);
        const unreadCount = Number(box.unreadCount || 0) || 0;
        const existing = chatMap.get(mid);
        if (existing) {
          existing.lastMessage = lastMessage;
          existing.lastTime = Math.max(existing.lastTime, lastTime);
          existing.unreadCount = unreadCount;
        } else {
          const cached = sess.userCache.get(mid);
          chatMap.set(mid, {
            mid,
            name: cached?.displayName || (mid.startsWith('u') ? mid.slice(0, 8) : 'トークルーム'),
            type: mid.startsWith('u') ? 'direct' : 'group',
            lastMessage,
            lastTime,
            unreadCount,
            pictureUrl: cached?.pictureUrl || '',
          });
        }
      }

      const chats = [...chatMap.values()].sort((a, b) => (b.lastTime || 0) - (a.lastTime || 0));
      res.json({ chats });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Recent messages with E2EE decryption, sender resolution, sticker & media proxy URLs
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

      res.json({ messages: formatted });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Send text message
  app.post('/api/line/messages/send', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const text = String(req.body?.text || '').trim();
    if (!isValidMid(to)) {
      res.status(400).json({ error: '送信先が正しくありません。' });
      return;
    }
    if (!text || text.length > 4000) {
      res.status(400).json({ error: 'メッセージを入力してください（4000文字以内）。' });
      return;
    }

    try {
      const sent = await sess.client.base.talk.sendMessage({
        to,
        text,
        e2ee: true,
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
          } satisfies FormattedLineMessage,
        });
      } catch (err2) {
        res.status(500).json({ error: formatLineError(err2) });
      }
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
    const kind: 'image' | 'video' | 'file' =
      rawKind === 'image' ? 'image' : rawKind === 'video' ? 'video' : 'file';
    const rawFileName = String(req.body?.fileName || (kind === 'image' ? 'image.jpg' : 'file.bin'));
    const fileName = sanitizeFileName(rawFileName, kind === 'image' ? 'image.jpg' : 'file.bin');
    const rawMime = String(req.body?.mimeType || 'application/octet-stream').trim().toLowerCase();
    const safeMime = /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(rawMime)
      ? rawMime
      : kind === 'image'
        ? 'image/jpeg'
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
        const uploaded = await sess.client.base.obs.uploadObjTalk(
          to,
          kind,
          blob,
          undefined,
          fileName,
        );
        messageId = uploaded.objId || `local-${Date.now()}`;
      }

      const ct = kind === 'image' ? 'IMAGE' : kind === 'video' ? 'VIDEO' : 'FILE';
      const validId = isValidMessageId(messageId);
      const message: FormattedLineMessage = {
        id: messageId,
        from: sess.profile.mid,
        text: kind === 'image' ? '[画像]' : kind === 'video' ? '[動画]' : fileName,
        contentType: ct,
        kind,
        createdTime: Date.now(),
        isMyMessage: true,
        fileName: kind === 'file' ? fileName : undefined,
        fileSize: kind === 'file' ? buf.length : undefined,
        mediaUrl: validId && kind !== 'file' ? makeMediaProxyUrl(sess.id, messageId, true) : undefined,
        downloadUrl: validId ? makeMediaProxyUrl(sess.id, messageId, false) : undefined,
      };
      res.json({ ok: true, message });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Authenticated OBS media download proxy (only numeric LINE message IDs allowed)
  app.get('/api/line/media', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req, true);
    if (!sess) {
      res.status(401).end();
      return;
    }
    const messageId = String(req.query.id || '').trim();
    const isPreview = req.query.preview === '1';
    if (!isValidMessageId(messageId)) {
      res.status(400).end();
      return;
    }
    try {
      const targetUrl = sess.client.base.obs.getMessageDataUrl(messageId, isPreview, false);
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.line-apps.com')) {
        res.status(400).end();
        return;
      }
      const upstream = await sess.client.base.fetch(targetUrl, {
        headers: {
          accept: '*/*',
          'x-line-application': sess.client.base.request.systemType,
          'x-Line-access': sess.client.base.authToken || '',
        },
      });
      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).end();
        return;
      }
      const ct = (upstream.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim();
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (!ct.startsWith('image/') && !ct.startsWith('video/') && !ct.startsWith('audio/')) {
        res.setHeader('Content-Disposition', `attachment; filename="line-${messageId}"`);
      }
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
}
