import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import QRCode from 'qrcode';
import {
  Client,
  loginWithAuthToken,
  loginWithPassword,
} from '@evex-dev/linejs';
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
const MAX_PENDING_LOGINS = 60;
const MAX_ACTIVE_SESSIONS = 30;
const LINE_JS_VERSION = '3.6.14';

interface LineProfileSummary {
  mid: string;
  displayName: string;
  statusMessage: string;
  picturePath: string;
  pictureUrl: string;
}

interface PendingLogin {
  id: string;
  mode: 'qr' | 'password';
  device: SupportedDevice;
  status: 'waiting_qr' | 'qr_ready' | 'pending' | 'pincode' | 'success' | 'error';
  qrUrl?: string;
  qrDataUrl?: string;
  pincode?: string;
  sessionId?: string;
  profile?: LineProfileSummary;
  error?: string;
  expiresAt: number;
}

interface ActiveLineSession {
  id: string;
  client: Client;
  storage: MemoryStorage;
  device: SupportedDevice;
  profile: LineProfileSummary;
  expiresAt: number;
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

function makeAvatarProxyUrl(picturePath: unknown): string {
  const p = String(picturePath || '').trim();
  if (!p || !p.startsWith('/') || p.includes('..') || !/^\/[A-Za-z0-9_./-]+$/.test(p)) {
    return '';
  }
  return `/api/line/avatar?path=${encodeURIComponent(p)}`;
}

async function fetchProfileSummary(client: Client): Promise<LineProfileSummary> {
  const raw = await client.getMyProfile();
  const picturePath = String(raw.picturePath || '');
  return {
    mid: String(raw.mid || ''),
    displayName: String(raw.displayName || 'LINE ユーザー'),
    statusMessage: String(raw.statusMessage || ''),
    picturePath,
    pictureUrl: makeAvatarProxyUrl(picturePath),
  };
}

function formatLineError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || 'エラーが発生しました');
  if (msg.length > 240) return msg.slice(0, 240) + '...';
  return msg;
}

async function storeAuthenticatedSession(
  client: Client,
  storage: MemoryStorage,
  device: SupportedDevice,
): Promise<{ sessionId: string; profile: LineProfileSummary }> {
  pruneMaps();
  let profile: LineProfileSummary;
  try {
    profile = await fetchProfileSummary(client);
  } catch {
    profile = {
      mid: '',
      displayName: 'LINE ユーザー',
      statusMessage: '',
      picturePath: '',
      pictureUrl: '',
    };
  }
  const sessionId = newOpaqueId();
  activeSessions.set(sessionId, {
    id: sessionId,
    client,
    storage,
    device,
    profile,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return { sessionId, profile };
}

function getSessionFromReq(req: Request): ActiveLineSession | null {
  pruneMaps();
  const sessionId = String(req.headers['x-line-session'] || '').trim();
  if (!sessionId || sessionId.length > 100 || !/^[A-Za-z0-9_-]+$/.test(sessionId)) {
    return null;
  }
  const sess = activeSessions.get(sessionId);
  if (!sess) return null;
  sess.expiresAt = Date.now() + SESSION_TTL_MS;
  return sess;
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

function getMessagePreviewText(raw: Record<string, unknown>): string {
  const text = typeof raw.text === 'string' ? raw.text : '';
  if (text) return text;
  const ct = String(raw.contentType ?? '');
  if (ct === '1' || ct === 'IMAGE') return '[画像]';
  if (ct === '2' || ct === 'VIDEO') return '[動画]';
  if (ct === '3' || ct === 'AUDIO') return '[音声メッセージ]';
  if (ct === '7' || ct === 'STICKER') return '[スタンプ]';
  if (ct === '13' || ct === 'CONTACT') return '[連絡先]';
  if (ct === '14' || ct === 'FILE') return '[ファイル]';
  if (ct === '15' || ct === 'LOCATION') return '[位置情報]';
  return '[メッセージ]';
}

function safeUserDisplayName(raw: Record<string, unknown>): string {
  const contact = (raw.contact as Record<string, unknown> | undefined) || raw;
  return String(
    contact.displayNameOverridden ||
      contact.displayName ||
      raw.displayName ||
      raw.mid ||
      'ユーザー',
  );
}

function safeUserPicturePath(raw: Record<string, unknown>): string {
  const contact = (raw.contact as Record<string, unknown> | undefined) || raw;
  return String(contact.picturePath || raw.picturePath || '');
}

function safeUserStatusMessage(raw: Record<string, unknown>): string {
  const contact = (raw.contact as Record<string, unknown> | undefined) || raw;
  return String(contact.statusMessage || raw.statusMessage || '');
}

function isValidMid(mid: string): boolean {
  return Boolean(mid && mid.length <= 64 && /^[ucrm][0-9a-f]{16,40}$/i.test(mid));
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

  // Start QR Code (SQR2) login
  app.post('/api/line/login/qr/start', (req: Request, res: Response) => {
    pruneMaps();
    const device = parseDevice(req.body?.device);
    const loginId = newOpaqueId();
    const entry: PendingLogin = {
      id: loginId,
      mode: 'qr',
      device,
      status: 'waiting_qr',
      expiresAt: Date.now() + LOGIN_TTL_MS,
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

    // Always force v3 (createQrCodeForSecure + qrCodeLoginV2ForSecure) so ALL 4 devices including IOSIPAD work on LINE 26+
    void base.loginProcess
      .withQrCode({ v3: true })
      .then(async () => {
        try {
          await base.loginProcess.ready();
        } catch {
          // Preserve issued token even if initial profile check transiently fails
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
    });
  });

  // Start Email + Password login (credentials never stored or logged)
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
    const entry: PendingLogin = {
      id: loginId,
      mode: 'password',
      device,
      status: 'pending',
      expiresAt: Date.now() + LOGIN_TTL_MS,
    };
    pendingLogins.set(loginId, entry);

    const storage = new MemoryStorage();

    void loginWithPassword(
      {
        email,
        password,
        onPincodeRequest: (pin: string) => {
          const current = pendingLogins.get(loginId);
          if (!current) return;
          current.pincode = String(pin || '');
          current.status = 'pincode';
          current.expiresAt = Date.now() + LOGIN_TTL_MS;
        },
      },
      { device, storage },
    )
      .then(async (client) => {
        const current = pendingLogins.get(loginId);
        if (!current) return;
        const { sessionId, profile } = await storeAuthenticatedSession(client, storage, device);
        current.sessionId = sessionId;
        current.profile = profile;
        current.status = 'success';
        current.expiresAt = Date.now() + LOGIN_TTL_MS;
      })
      .catch((err) => {
        const current = pendingLogins.get(loginId);
        if (!current) return;
        current.status = 'error';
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
    });
  });

  // Restore session via authToken or linejs session JSON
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

      const client = await loginWithAuthToken(token, { device, storage });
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

  // Friends list
  app.get('/api/line/friends', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    try {
      const users = await sess.client.fetchUsers();
      const friends = users
        .map((u) => {
          const raw = (u.raw || {}) as unknown as Record<string, unknown>;
          const picPath = safeUserPicturePath(raw);
          return {
            mid: String(u.mid || ''),
            displayName: safeUserDisplayName(raw),
            statusMessage: safeUserStatusMessage(raw),
            pictureUrl: makeAvatarProxyUrl(picPath),
          };
        })
        .filter((f) => Boolean(f.mid))
        .sort((a, b) => a.displayName.localeCompare(b.displayName, 'ja'));

      res.json({ friends });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Joined group chats + recent 1:1 message boxes
  app.get('/api/line/chats', async (req: Request, res: Response) => {
    const sess = getSessionFromReq(req);
    if (!sess) {
      res.status(401).json({ error: 'セッションが切れています。' });
      return;
    }
    try {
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

      const friendsByMid = new Map<string, { displayName: string; pictureUrl: string }>();
      try {
        const users = await sess.client.fetchUsers();
        for (const u of users) {
          const raw = (u.raw || {}) as unknown as Record<string, unknown>;
          const picPath = safeUserPicturePath(raw);
          friendsByMid.set(String(u.mid || ''), {
            displayName: safeUserDisplayName(raw),
            pictureUrl: makeAvatarProxyUrl(picPath),
          });
        }
      } catch {
        // continue with chats even if friends list fails
      }

      try {
        const joinedChats = await sess.client.fetchJoinedChats();
        for (const c of joinedChats) {
          const raw = (c.raw || {}) as unknown as Record<string, unknown>;
          const extra = raw.extra as Record<string, unknown> | undefined;
          const groupExtra = extra?.groupExtra as Record<string, unknown> | undefined;
          const memberMids = (groupExtra?.memberMids as Record<string, unknown> | undefined) || {};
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

      try {
        const boxesRes = await sess.client.base.talk.getMessageBoxes({
          messageBoxListRequest: {
            messageBoxCountLimit: 50,
            lastMessagesPerMessageBoxCount: 1,
            withUnreadCount: true,
          },
        });
        const boxes = Array.isArray(boxesRes?.messageBoxes)
          ? (boxesRes.messageBoxes as unknown as Array<Record<string, unknown>>)
          : [];
        for (const box of boxes) {
          const mid = String(box.id || '');
          if (!mid) continue;
          const lastMsgs = Array.isArray(box.lastMessages)
            ? (box.lastMessages as Array<Record<string, unknown>>)
            : [];
          const last = lastMsgs[0];
          const lastMessage = last ? getMessagePreviewText(last) : '';
          const lastTime = last ? extractBigIntNumber(last.createdTime) : extractBigIntNumber(box.lastModifiedTime);
          const unreadCount = Number(box.unreadCount || 0) || 0;
          const existing = chatMap.get(mid);
          if (existing) {
            existing.lastMessage = lastMessage;
            existing.lastTime = lastTime;
            existing.unreadCount = unreadCount;
          } else {
            const friend = friendsByMid.get(mid);
            chatMap.set(mid, {
              mid,
              name: friend?.displayName || (mid.startsWith('u') ? '友だち' : 'トークルーム'),
              type: mid.startsWith('u') ? 'direct' : 'group',
              lastMessage,
              lastTime,
              unreadCount,
              pictureUrl: friend?.pictureUrl || '',
            });
          }
        }
      } catch {
        // fallback: still return joined group chats
      }

      const chats = [...chatMap.values()].sort((a, b) => (b.lastTime || 0) - (a.lastTime || 0));
      res.json({ chats });
    } catch (err) {
      res.status(500).json({ error: formatLineError(err) });
    }
  });

  // Recent messages for a chat or 1:1 friend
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
    const limit = Math.min(Math.max(Number(req.query.limit) || 40, 1), 80);

    try {
      const rawMessages = await sess.client.base.talk.getRecentMessagesV2({
        messageBoxId: to,
        messagesCount: limit,
      });
      const list = Array.isArray(rawMessages)
        ? (rawMessages as unknown as Array<Record<string, unknown>>)
        : [];
      const myMid = sess.profile.mid;

      const messages = list
        .map((m) => {
          const from = String(m.from || '');
          const createdTime = extractBigIntNumber(m.createdTime);
          return {
            id: String(m.id || ''),
            from,
            text: getMessagePreviewText(m),
            contentType: String(m.contentType ?? ''),
            createdTime,
            isMyMessage: Boolean(myMid && from === myMid),
          };
        })
        .reverse();

      res.json({ messages });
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
      const sentRaw = (sent || {}) as unknown as Record<string, unknown>;
      res.json({
        ok: true,
        message: {
          id: String(sentRaw.id || `local-${Date.now()}`),
          from: sess.profile.mid,
          text,
          contentType: '0',
          createdTime: extractBigIntNumber(sentRaw.createdTime) || Date.now(),
          isMyMessage: true,
        },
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
            contentType: '0',
            createdTime: Date.now(),
            isMyMessage: true,
          },
        });
      } catch (err2) {
        res.status(500).json({ error: formatLineError(err2) });
      }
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
