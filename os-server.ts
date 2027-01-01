import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import net from 'node:net';
import type { Express, Request, Response } from 'express';

export type OsRole = 'owner' | 'admin' | 'moderator' | 'user';
export type OsDeviceMode = 'desktop' | 'mobile';

interface OsUserRecord {
  userId: string;
  userIdLower: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  role: OsRole;
  banned: boolean;
  banReason: string;
  suspendedUntil?: string;
  warningCount: number;
  preferredMode: OsDeviceMode | null;
  workspaceJson: Record<string, unknown>;
  createdAt: string;
  lastLoginAt: string;
}

interface OsSessionRecord {
  tokenHash: string;
  userIdLower: string;
  expiresAt: number;
  createdAt: string;
}

interface OsAppRecord {
  id: string;
  name: string;
  description: string;
  authorId: string;
  authorName: string;
  category: string;
  version: string;
  icon: string;
  code: string;
  isAdult: boolean;
  reviewStatus: 'approved' | 'rejected' | 'hidden';
  reviewNote: string;
  downloads: number;
  createdAt: string;
  updatedAt: string;
}

interface OsDraftRecord {
  id: string;
  authorIdLower: string;
  name: string;
  description: string;
  category: string;
  version: string;
  icon: string;
  code: string;
  isAdult: boolean;
  updatedAt: string;
}

interface OsPasteRecord {
  id: string;
  title: string;
  content: string;
  language: string;
  authorId: string;
  burnAfterRead: boolean;
  views: number;
  createdAt: string;
  expiresAt: number;
}

interface OsDropRecord {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  dataBase64: string;
  authorId: string;
  createdAt: string;
  expiresAt: number;
}

interface OsShortRecord {
  code: string;
  targetUrl: string;
  authorId: string;
  clicks: number;
  createdAt: string;
}

interface OsLinkPageRecord {
  slug: string;
  authorIdLower: string;
  title: string;
  bio: string;
  accent: string;
  items: Array<{ label: string; url: string }>;
  updatedAt: string;
}

interface OsReportRecord {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: 'app' | 'user' | 'content' | 'other';
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote: string;
  resolvedBy: string;
  createdAt: string;
  resolvedAt: string;
}

interface OsLogRecord {
  id: string;
  actorId: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

interface OsInviteRecord {
  code: string;
  createdBy: string;
  createdAt: string;
  maxUses: number;
  usedCount: number;
  active: boolean;
  note: string;
}

interface OsSystemSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  disabledApps: string[];
  inviteOnly: boolean;
}

interface OsDatabase {
  users: OsUserRecord[];
  sessions: OsSessionRecord[];
  apps: OsAppRecord[];
  installed: Record<string, Record<string, { version: string; installedAt: string }>>;
  drafts: OsDraftRecord[];
  pastes: OsPasteRecord[];
  drops: OsDropRecord[];
  shorts: OsShortRecord[];
  links: OsLinkPageRecord[];
  reports: OsReportRecord[];
  logs: OsLogRecord[];
  invites: OsInviteRecord[];
  settings: OsSystemSettings;
}

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'kaito-os-db.json');
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_LOGS = 500;
const MAX_DROP_BYTES = 5 * 1024 * 1024;
const OWNER_USER_ID_LOWER = 'kaito';

function defaultSettings(): OsSystemSettings {
  return {
    maintenanceMode: false,
    maintenanceMessage: '現在メンテナンス中です。しばらくしてから再度お試しください。',
    disabledApps: [],
    inviteOnly: false,
  };
}

function emptyDb(): OsDatabase {
  return {
    users: [],
    sessions: [],
    apps: [],
    installed: {},
    drafts: [],
    pastes: [],
    drops: [],
    shorts: [],
    links: [],
    reports: [],
    logs: [],
    invites: [],
    settings: defaultSettings(),
  };
}

let dbCache: OsDatabase | null = null;

function loadDb(): OsDatabase {
  if (dbCache) return dbCache;
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<OsDatabase>;
      const rawSet = (raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) as Partial<OsSystemSettings>;
      dbCache = {
        users: Array.isArray(raw.users) ? raw.users : [],
        sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
        apps: Array.isArray(raw.apps) ? raw.apps : [],
        installed: raw.installed && typeof raw.installed === 'object' ? raw.installed : {},
        drafts: Array.isArray(raw.drafts) ? raw.drafts : [],
        pastes: Array.isArray(raw.pastes) ? raw.pastes : [],
        drops: Array.isArray(raw.drops) ? raw.drops : [],
        shorts: Array.isArray(raw.shorts) ? raw.shorts : [],
        links: Array.isArray(raw.links) ? raw.links : [],
        reports: Array.isArray(raw.reports) ? raw.reports : [],
        logs: Array.isArray(raw.logs) ? raw.logs : [],
        invites: Array.isArray(raw.invites) ? raw.invites : [],
        settings: {
          maintenanceMode: Boolean(rawSet.maintenanceMode),
          maintenanceMessage:
            typeof rawSet.maintenanceMessage === 'string' && rawSet.maintenanceMessage.trim()
              ? rawSet.maintenanceMessage.trim().slice(0, 200)
              : defaultSettings().maintenanceMessage,
          disabledApps: Array.isArray(rawSet.disabledApps)
            ? rawSet.disabledApps.filter((x): x is string => typeof x === 'string')
            : [],
          inviteOnly: Boolean(rawSet.inviteOnly),
        },
      };
      return dbCache;
    }
  } catch {
    // Fallback to clean DB if unreadable
  }
  dbCache = emptyDb();
  return dbCache;
}

function saveDb(db: OsDatabase): void {
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    const now = Date.now();
    db.sessions = db.sessions.filter((s) => s.expiresAt > now);
    db.pastes = db.pastes.filter((p) => p.expiresAt > now);
    db.drops = db.drops.filter((d) => d.expiresAt > now);
    if (db.logs.length > MAX_LOGS) {
      db.logs = db.logs.slice(db.logs.length - MAX_LOGS);
    }
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error('[kaito-os] Failed to persist DB:', err);
  }
}

function addLog(db: OsDatabase, actorId: string, action: string, target: string, detail = ''): void {
  db.logs.push({
    id: crypto.randomBytes(8).toString('hex'),
    actorId,
    action,
    target,
    detail: detail.slice(0, 240),
    createdAt: new Date().toISOString(),
  });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function newToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

function sanitizeUser(u: OsUserRecord) {
  return {
    userId: u.userId,
    username: u.username,
    role: u.role,
    banned: u.banned,
    banReason: u.banReason,
    suspendedUntil: u.suspendedUntil || '',
    warningCount: u.warningCount,
    preferredMode: u.preferredMode,
    workspaceJson: u.workspaceJson || {},
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function isUserSuspended(u: OsUserRecord): boolean {
  if (!u.suspendedUntil) return false;
  const ts = Date.parse(u.suspendedUntil);
  return Number.isFinite(ts) && ts > Date.now();
}

function isValidUserId(raw: string): boolean {
  return /^[A-Za-z0-9_.-]{3,32}$/.test(raw);
}

function isValidUsername(raw: string): boolean {
  return raw.length >= 2 && raw.length <= 24 && !/[\r\n<>]/.test(raw);
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isPrivateIp(ip: string): boolean {
  const clean = ip.toLowerCase();
  if (clean.includes(':')) {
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
    const v4 = clean.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4) return isPrivateIp(v4[1]);
    return false;
  }
  const parts = clean.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('http/https URL のみ指定できます。');
  }
  if (parsed.username || parsed.password) {
    throw new Error('認証情報付きURLは許可されていません。');
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost') {
    throw new Error('許可されていないホストです。');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('内部IPへのアクセスは禁止されています。');
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length) throw new Error('ホストを解決できませんでした。');
  for (const r of records) {
    if (isPrivateIp(r.address)) throw new Error('内部IPへのアクセスは禁止されています。');
  }
  return parsed;
}

// Safety review scanner for kaito-studio apps before publishing to kaito-app
function scanStudioCode(code: string, name: string, description: string): { ok: boolean; note: string } {
  const combined = `${name}\n${description}\n${code}`;
  const checks: Array<{ re: RegExp; reason: string }> = [
    { re: /coinhive|cryptonight|webminer|monero.*miner/i, reason: 'マイニングコードの可能性があるため公開を拒否しました。' },
    { re: /document\.cookie[\s\S]{0,120}(fetch|XMLHttpRequest|sendBeacon)/i, reason: 'Cookieを外部送信する危険な挙動を検出しました。' },
    { re: /(parent|top)\.localStorage|(parent|top)\.sessionStorage/i, reason: '親OSのストレージへ不正アクセスするコードは禁止されています。' },
    { re: /new\s+WebSocket\s*\(/i, reason: 'チャットサイト公開・リアルタイム中継の可能性があるため公開できません。' },
    { re: /socket\.io|firebaseio\.com.*chat|pusher\.com/i, reason: 'チャットサイトの公開・運営は利用規約で禁止されています。' },
    { re: /phishing|クレジットカード番号.*送信|パスワードを入力してください.*webhook/i, reason: 'フィッシング・詐欺の可能性があるため公開を拒否しました。' },
    { re: /discord(?:app)?\.com\/api\/webhooks/i, reason: '外部Webhookへの情報送信コードは禁止されています。' },
  ];
  for (const c of checks) {
    if (c.re.test(combined)) {
      return { ok: false, note: c.reason };
    }
  }
  return { ok: true, note: '自動安全審査を通過しました（サンドボックス実行）' };
}

function getAuthenticatedUser(req: Request): OsUserRecord | null {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || token.length > 200) return null;
  const db = loadDb();
  const h = hashToken(token);
  const now = Date.now();
  const session = db.sessions.find((s) => s.tokenHash === h && s.expiresAt > now);
  if (!session) return null;
  const user = db.users.find((u) => u.userIdLower === session.userIdLower);
  if (!user || user.banned || isUserSuspended(user)) return null;
  return user;
}

function canDeleteApps(role: OsRole): boolean {
  return role === 'owner' || role === 'admin';
}

function canViewModeration(role: OsRole): boolean {
  return role === 'owner' || role === 'admin' || role === 'moderator';
}

function canManageUsers(role: OsRole): boolean {
  return role === 'owner';
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/gi, ' ');
}

function createExtractiveSummary(text: string, maxSentences = 3): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const sentences = cleaned
    .split(/(?<=[。！？.!?])\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);
  if (sentences.length <= maxSentences) return sentences.join(' ');
  const freq = new Map<string, number>();
  for (const w of cleaned.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []) {
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  const scored = sentences.map((s, idx) => {
    const words = s.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];
    const score =
      words.reduce((acc, w) => acc + (freq.get(w) || 0), 0) / Math.max(words.length, 1) +
      (idx === 0 ? 1.5 : 0);
    return { s, idx, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.s)
    .join(' ');
}

export function registerOsRoutes(app: Express): void {
  // Enforce maintenance mode on mutating OS endpoints for non-owner/admin users
  app.use((req: Request, res: Response, next) => {
    if (
      req.method !== 'GET' &&
      req.method !== 'HEAD' &&
      req.method !== 'OPTIONS' &&
      req.path.startsWith('/api/os/') &&
      !req.path.startsWith('/api/os/auth/') &&
      !req.path.startsWith('/api/os/owner/') &&
      !req.path.startsWith('/api/os/mod/')
    ) {
      const db = loadDb();
      if (db.settings.maintenanceMode) {
        const actor = getAuthenticatedUser(req);
        if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
          res.status(503).json({ error: db.settings.maintenanceMessage });
          return;
        }
      }
    }
    next();
  });

  // Public status + real registered user count (zero fake numbers)
  app.get('/api/os/stats', (_req: Request, res: Response) => {
    const db = loadDb();
    const ownerClaimed =
      db.users.some((u) => u.userIdLower === OWNER_USER_ID_LOWER) ||
      Boolean(process.env.OWNER_PASSWORD?.trim());
    res.json({
      totalUsers: db.users.length,
      totalApps: db.apps.filter((a) => a.reviewStatus === 'approved').length,
      ownerClaimed,
      supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
      maintenanceMode: db.settings.maintenanceMode,
      maintenanceMessage: db.settings.maintenanceMessage,
      disabledApps: db.settings.disabledApps,
      inviteOnly: db.settings.inviteOnly,
    });
  });

  // Register account (user_id='kaito' claims Owner exclusively if unclaimed & OWNER_PASSWORD not set)
  app.post('/api/os/auth/register', (req: Request, res: Response) => {
    const db = loadDb();
    const userId = String(req.body?.userId || '').trim();
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');

    if (!isValidUserId(userId)) {
      res.status(400).json({ error: 'ユーザーIDは3〜32文字の半角英数字・_・-・.で入力してください。' });
      return;
    }
    if (!isValidUsername(username)) {
      res.status(400).json({ error: 'ユーザー名は2〜24文字で入力してください。' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'パスワードは6文字以上で入力してください。' });
      return;
    }

    const userIdLower = userId.toLowerCase();
    const usernameLower = username.toLowerCase();

    if (userIdLower === OWNER_USER_ID_LOWER && process.env.OWNER_PASSWORD?.trim()) {
      res.status(403).json({ error: 'このユーザーIDは登録できません。' });
      return;
    }
    if (db.users.some((u) => u.userIdLower === userIdLower)) {
      res.status(409).json({ error: 'このユーザーIDは既に使用されています。' });
      return;
    }
    if (db.users.some((u) => u.usernameLower === usernameLower)) {
      res.status(409).json({ error: 'このユーザー名は既に使用されています。' });
      return;
    }

    const role: OsRole = userIdLower === OWNER_USER_ID_LOWER ? 'owner' : 'user';
    if (role !== 'owner' && db.settings.maintenanceMode) {
      res.status(503).json({ error: db.settings.maintenanceMessage });
      return;
    }
    const rawInvite = String(req.body?.inviteCode || '').trim().toUpperCase();
    if (role !== 'owner' && (db.settings.inviteOnly || rawInvite)) {
      const invite = db.invites.find((iv) => iv.code.toUpperCase() === rawInvite && iv.active);
      if (!invite || (invite.maxUses > 0 && invite.usedCount >= invite.maxUses)) {
        res.status(403).json({ error: '有効な招待コードを入力してください。' });
        return;
      }
      invite.usedCount += 1;
      addLog(db, userId, 'invite_use', invite.code, `使用回数 ${invite.usedCount}/${invite.maxUses || '∞'}`);
    }

    const nowIso = new Date().toISOString();
    const user: OsUserRecord = {
      userId,
      userIdLower,
      username,
      usernameLower,
      passwordHash: hashPassword(password),
      role,
      banned: false,
      banReason: '',
      warningCount: 0,
      preferredMode: null,
      workspaceJson: {},
      createdAt: nowIso,
      lastLoginAt: nowIso,
    };
    db.users.push(user);

    const token = newToken();
    db.sessions.push({
      tokenHash: hashToken(token),
      userIdLower,
      expiresAt: Date.now() + SESSION_TTL_MS,
      createdAt: nowIso,
    });
    addLog(db, user.userId, 'register', user.userId, role === 'owner' ? 'オーナーアカウント作成' : '新規登録');
    saveDb(db);

    res.status(201).json({
      token,
      user: sanitizeUser(user),
      totalUsers: db.users.length,
    });
  });

  // Login account
  app.post('/api/os/auth/login', (req: Request, res: Response) => {
    const db = loadDb();
    const userId = String(req.body?.userId || '').trim();
    const password = String(req.body?.password || '');
    if (!userId || !password) {
      res.status(400).json({ error: 'ユーザーIDとパスワードを入力してください。' });
      return;
    }
    const userIdLower = userId.toLowerCase();
    let user = db.users.find((u) => u.userIdLower === userIdLower);

    // If OWNER_PASSWORD env var is configured, it always authenticates/overrides 'kaito'
    const envOwnerPw = process.env.OWNER_PASSWORD?.trim();
    if (userIdLower === OWNER_USER_ID_LOWER && envOwnerPw) {
      const a = Buffer.from(password);
      const b = Buffer.from(envOwnerPw);
      const matches = a.length === b.length && crypto.timingSafeEqual(a, b);
      if (!matches) {
        res.status(401).json({ error: 'ユーザーIDまたはパスワードが正しくありません。' });
        return;
      }
      if (!user) {
        const nowIso = new Date().toISOString();
        user = {
          userId: 'kaito',
          userIdLower: OWNER_USER_ID_LOWER,
          username: 'kaito',
          usernameLower: 'kaito',
          passwordHash: hashPassword(envOwnerPw),
          role: 'owner',
          banned: false,
          banReason: '',
          warningCount: 0,
          preferredMode: null,
          workspaceJson: {},
          createdAt: nowIso,
          lastLoginAt: nowIso,
        };
        db.users.push(user);
      } else {
        user.role = 'owner';
      }
    } else {
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'ユーザーIDまたはパスワードが正しくありません。' });
        return;
      }
    }

    if (db.settings.maintenanceMode && user.role !== 'owner' && user.role !== 'admin') {
      res.status(503).json({ error: db.settings.maintenanceMessage });
      return;
    }

    if (user.banned) {
      res.status(403).json({
        error: user.banReason
          ? `このアカウントは利用停止されています（理由: ${user.banReason}）。`
          : 'このアカウントは利用停止されています。',
      });
      return;
    }

    if (isUserSuspended(user)) {
      res.status(403).json({
        error: `このアカウントは一時停止中です（解除予定: ${new Date(user.suspendedUntil!).toLocaleString('ja-JP')}）。`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    user.lastLoginAt = nowIso;
    const token = newToken();
    db.sessions.push({
      tokenHash: hashToken(token),
      userIdLower: user.userIdLower,
      expiresAt: Date.now() + SESSION_TTL_MS,
      createdAt: nowIso,
    });
    addLog(db, user.userId, 'login', user.userId, '');
    saveDb(db);

    res.json({
      token,
      user: sanitizeUser(user),
      totalUsers: db.users.length,
    });
  });

  app.get('/api/os/auth/me', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    res.json({
      user: sanitizeUser(user),
      installed: db.installed[user.userIdLower] || {},
      totalUsers: db.users.length,
    });
  });

  app.post('/api/os/auth/logout', (req: Request, res: Response) => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) {
      const db = loadDb();
      const h = hashToken(token);
      db.sessions = db.sessions.filter((s) => s.tokenHash !== h);
      saveDb(db);
    }
    res.json({ ok: true });
  });

  // Save workspace settings (JSON text only — never raw wallpaper blobs)
  app.put('/api/os/workspace', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    const record = db.users.find((u) => u.userIdLower === user.userIdLower);
    if (!record) {
      res.status(404).json({ error: 'ユーザーが見つかりません。' });
      return;
    }
    const mode = req.body?.preferredMode;
    if (mode === 'desktop' || mode === 'mobile') {
      record.preferredMode = mode;
    }
    if (req.body?.workspaceJson && typeof req.body.workspaceJson === 'object' && !Array.isArray(req.body.workspaceJson)) {
      const serialized = JSON.stringify(req.body.workspaceJson);
      if (serialized.length > 32_000) {
        res.status(413).json({ error: '設定データが大きすぎます（画像データは端末内保存を使ってください）。' });
        return;
      }
      record.workspaceJson = req.body.workspaceJson as Record<string, unknown>;
    }
    saveDb(db);
    res.json({ ok: true, user: sanitizeUser(record) });
  });

  // -------------------------------------------------------------------------
  // kaito-app (App Store) & kaito-studio (App Builder)
  // -------------------------------------------------------------------------
  app.get('/api/os/apps', (req: Request, res: Response) => {
    const db = loadDb();
    const user = getAuthenticatedUser(req);
    const sort = String(req.query.sort || 'new');
    const q = String(req.query.q || '').trim().toLowerCase();
    const includeAll = req.query.all === '1' && user && canViewModeration(user.role);

    let list = db.apps.filter((a) => includeAll || a.reviewStatus === 'approved');
    if (q) {
      list = list.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.authorName.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q),
      );
    }
    if (sort === 'popular') {
      list = [...list].sort((a, b) => b.downloads - a.downloads || b.createdAt.localeCompare(a.createdAt));
    } else {
      list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    const installedMap = user ? db.installed[user.userIdLower] || {} : {};
    res.json({
      apps: list.map((a) => ({
        ...a,
        installedVersion: installedMap[a.id]?.version || null,
      })),
    });
  });

  app.get('/api/os/drafts', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    const drafts = db.drafts
      .filter((d) => d.authorIdLower === user.userIdLower)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json({ drafts });
  });

  app.post('/api/os/drafts', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    const id = String(req.body?.id || '').trim() || `draft-${crypto.randomBytes(6).toString('hex')}`;
    const name = String(req.body?.name || '').trim().slice(0, 40) || '無題アプリ';
    const description = String(req.body?.description || '').trim().slice(0, 400);
    const category = String(req.body?.category || 'ツール').trim().slice(0, 20);
    const version = String(req.body?.version || '1.0.0').trim().slice(0, 16);
    const icon = String(req.body?.icon || '').trim().slice(0, 64_000);
    const code = String(req.body?.code || '').slice(0, 120_000);
    const isAdult = Boolean(req.body?.isAdult);
    const nowIso = new Date().toISOString();

    const existing = db.drafts.find((d) => d.id === id && d.authorIdLower === user.userIdLower);
    if (existing) {
      existing.name = name;
      existing.description = description;
      existing.category = category;
      existing.version = version;
      existing.icon = icon;
      existing.code = code;
      existing.isAdult = isAdult;
      existing.updatedAt = nowIso;
    } else {
      const userCount = db.drafts.filter((d) => d.authorIdLower === user.userIdLower).length;
      if (userCount >= 30) {
        res.status(400).json({ error: '下書き保存は最大30件までです。' });
        return;
      }
      db.drafts.push({
        id,
        authorIdLower: user.userIdLower,
        name,
        description,
        category,
        version,
        icon,
        code,
        isAdult,
        updatedAt: nowIso,
      });
    }
    addLog(db, user.userId, 'draft_save', id, name);
    saveDb(db);
    res.json({ ok: true, id });
  });

  app.delete('/api/os/drafts/:id', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const id = String(req.params.id || '').trim();
    if (!id || !/^[A-Za-z0-9_-]{4,80}$/.test(id)) {
      res.status(400).json({ error: '無効な下書きIDです。' });
      return;
    }
    const db = loadDb();
    const idx = db.drafts.findIndex((d) => d.id === id && d.authorIdLower === user.userIdLower);
    if (idx === -1) {
      res.status(404).json({ error: '下書きが見つかりません。' });
      return;
    }
    const removed = db.drafts.splice(idx, 1)[0];
    addLog(db, user.userId, 'draft_delete', id, removed.name);
    saveDb(db);
    res.json({ ok: true, id });
  });

  app.post('/api/os/apps/publish', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    const existingId = String(req.body?.id || '').trim();
    const name = String(req.body?.name || '').trim().slice(0, 40);
    const description = String(req.body?.description || '').trim().slice(0, 500);
    const category = String(req.body?.category || 'ツール').trim().slice(0, 20);
    const version = String(req.body?.version || '1.0.0').trim().slice(0, 16);
    const icon = String(req.body?.icon || '').trim().slice(0, 64_000);
    const code = String(req.body?.code || '').slice(0, 120_000);
    const isAdult = Boolean(req.body?.isAdult);

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'アプリ名を2文字以上で入力してください。' });
      return;
    }
    if (!code.trim()) {
      res.status(400).json({ error: 'HTML/JavaScriptコードを入力してください。' });
      return;
    }

    const review = scanStudioCode(code, name, description);
    if (!review.ok) {
      addLog(db, user.userId, 'app_rejected', name, review.note);
      saveDb(db);
      res.status(400).json({ error: review.note });
      return;
    }

    const nowIso = new Date().toISOString();
    const existing = existingId
      ? db.apps.find((a) => a.id === existingId && a.authorId.toLowerCase() === user.userIdLower)
      : undefined;

    if (existing) {
      existing.name = name;
      existing.description = description;
      existing.category = category;
      existing.version = version;
      existing.icon = icon;
      existing.code = code;
      existing.isAdult = isAdult;
      existing.reviewStatus = 'approved';
      existing.reviewNote = review.note;
      existing.updatedAt = nowIso;
      addLog(db, user.userId, 'app_update', existing.id, `${name} v${version}`);
      saveDb(db);
      res.json({ ok: true, app: existing });
      return;
    }

    const appRecord: OsAppRecord = {
      id: `app-${crypto.randomBytes(6).toString('hex')}`,
      name,
      description,
      authorId: user.userId,
      authorName: user.username,
      category,
      version,
      icon,
      code,
      isAdult,
      reviewStatus: 'approved',
      reviewNote: review.note,
      downloads: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.apps.push(appRecord);
    addLog(db, user.userId, 'app_publish', appRecord.id, `${name} v${version}`);
    saveDb(db);
    res.status(201).json({ ok: true, app: appRecord });
  });

  app.post('/api/os/apps/:id/install', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    const appRec = db.apps.find((a) => a.id === req.params.id && a.reviewStatus === 'approved');
    if (!appRec) {
      res.status(404).json({ error: 'アプリが見つかりません。' });
      return;
    }
    if (!db.installed[user.userIdLower]) db.installed[user.userIdLower] = {};
    const already = Boolean(db.installed[user.userIdLower][appRec.id]);
    db.installed[user.userIdLower][appRec.id] = {
      version: appRec.version,
      installedAt: new Date().toISOString(),
    };
    if (!already) {
      appRec.downloads += 1;
    }
    addLog(db, user.userId, already ? 'app_update_install' : 'app_install', appRec.id, appRec.name);
    saveDb(db);
    res.json({ ok: true, downloads: appRec.downloads, installedVersion: appRec.version });
  });

  app.delete('/api/os/apps/:id/install', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    if (db.installed[user.userIdLower]) {
      delete db.installed[user.userIdLower][req.params.id];
      saveDb(db);
    }
    res.json({ ok: true });
  });

  app.delete('/api/os/apps/:id', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    const idx = db.apps.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'アプリが見つかりません。' });
      return;
    }
    const target = db.apps[idx];
    const isAuthor = target.authorId.toLowerCase() === user.userIdLower;
    if (!isAuthor && !canDeleteApps(user.role)) {
      res.status(403).json({ error: 'このアプリを削除する権限がありません（オーナー・Adminのみ削除可）。' });
      return;
    }
    db.apps.splice(idx, 1);
    for (const userMap of Object.values(db.installed)) {
      delete userMap[target.id];
    }
    addLog(db, user.userId, 'app_delete', target.id, target.name);
    saveDb(db);
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Reports & Moderation / Owner Console (strict RBAC matrix)
  // -------------------------------------------------------------------------
  app.post('/api/os/reports', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    const rawType = String(req.body?.targetType || 'other');
    const targetType = (['app', 'user', 'content', 'other'].includes(rawType)
      ? rawType
      : 'other') as OsReportRecord['targetType'];
    const targetId = String(req.body?.targetId || '').trim().slice(0, 80);
    const reason = String(req.body?.reason || '').trim().slice(0, 600);
    if (!reason) {
      res.status(400).json({ error: '報告内容を入力してください。' });
      return;
    }
    const report: OsReportRecord = {
      id: `rep-${crypto.randomBytes(6).toString('hex')}`,
      reporterId: user.userId,
      reporterName: user.username,
      targetType,
      targetId,
      reason,
      status: 'open',
      resolutionNote: '',
      resolvedBy: '',
      createdAt: new Date().toISOString(),
      resolvedAt: '',
    };
    db.reports.unshift(report);
    addLog(db, user.userId, 'report_submit', `${targetType}:${targetId}`, reason.slice(0, 80));
    saveDb(db);
    res.status(201).json({ ok: true, report });
  });

  app.get('/api/os/mod/reports', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user || !canViewModeration(user.role)) {
      res.status(403).json({ error: '権限がありません。' });
      return;
    }
    const db = loadDb();
    res.json({ reports: db.reports });
  });

  app.patch('/api/os/mod/reports/:id', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user || !canViewModeration(user.role)) {
      res.status(403).json({ error: '権限がありません。' });
      return;
    }
    const db = loadDb();
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: '報告が見つかりません。' });
      return;
    }
    const status = String(req.body?.status || 'resolved');
    if (status === 'open' || status === 'resolved' || status === 'dismissed') {
      report.status = status;
    }
    report.resolutionNote = String(req.body?.resolutionNote || '').trim().slice(0, 400);
    report.resolvedBy = user.userId;
    report.resolvedAt = new Date().toISOString();
    addLog(db, user.userId, 'report_update', report.id, `${report.status}: ${report.resolutionNote}`);
    saveDb(db);
    res.json({ ok: true, report });
  });

  app.get('/api/os/mod/logs', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user || !canViewModeration(user.role)) {
      res.status(403).json({ error: '権限がありません。' });
      return;
    }
    const db = loadDb();
    res.json({ logs: [...db.logs].reverse().slice(0, 200) });
  });

  // Owner-only user management (role changes + BAN/unban + warnings)
  app.get('/api/os/owner/users', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user || !canManageUsers(user.role)) {
      res.status(403).json({ error: 'ユーザー管理はオーナー専用です。' });
      return;
    }
    const db = loadDb();
    res.json({ users: db.users.map(sanitizeUser) });
  });

  app.patch('/api/os/owner/users/:userId', (req: Request, res: Response) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || !canManageUsers(actor.role)) {
      res.status(403).json({ error: 'ユーザー管理はオーナー専用です。' });
      return;
    }
    const db = loadDb();
    const targetLower = String(req.params.userId || '').toLowerCase();
    if (targetLower === OWNER_USER_ID_LOWER) {
      res.status(400).json({ error: 'オーナー自身の権限・停止状態は変更できません。' });
      return;
    }
    const target = db.users.find((u) => u.userIdLower === targetLower);
    if (!target) {
      res.status(404).json({ error: 'ユーザーが見つかりません。' });
      return;
    }
    const nextRole = req.body?.role;
    if (nextRole === 'admin' || nextRole === 'moderator' || nextRole === 'user') {
      target.role = nextRole;
      addLog(db, actor.userId, 'role_change', target.userId, `→ ${nextRole}`);
    }
    if (typeof req.body?.banned === 'boolean') {
      target.banned = req.body.banned;
      target.banReason = String(req.body?.banReason || '').trim().slice(0, 200);
      if (target.banned) {
        db.sessions = db.sessions.filter((s) => s.userIdLower !== target.userIdLower);
      }
      addLog(db, actor.userId, target.banned ? 'user_ban' : 'user_unban', target.userId, target.banReason);
    }
    if (typeof req.body?.suspendedHours === 'number') {
      const hrs = req.body.suspendedHours;
      if (hrs <= 0) {
        target.suspendedUntil = '';
        addLog(db, actor.userId, 'user_unsuspend', target.userId, '一時停止解除');
      } else {
        const clamped = Math.min(hrs, 24 * 365);
        target.suspendedUntil = new Date(Date.now() + clamped * 3600 * 1000).toISOString();
        db.sessions = db.sessions.filter((s) => s.userIdLower !== target.userIdLower);
        addLog(db, actor.userId, 'user_suspend', target.userId, `${clamped}時間停止`);
      }
    }
    if (req.body?.addWarning === true) {
      target.warningCount += 1;
      addLog(db, actor.userId, 'user_warn', target.userId, `警告累計 ${target.warningCount}`);
    }
    saveDb(db);
    res.json({ ok: true, user: sanitizeUser(target) });
  });

  // Force logout user (revoke all active sessions)
  app.post('/api/os/owner/users/:userId/force-logout', (req: Request, res: Response) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || !canManageUsers(actor.role)) {
      res.status(403).json({ error: 'ユーザー管理はオーナー専用です。' });
      return;
    }
    const db = loadDb();
    const targetLower = String(req.params.userId || '').toLowerCase();
    const target = db.users.find((u) => u.userIdLower === targetLower);
    if (!target) {
      res.status(404).json({ error: 'ユーザーが見つかりません。' });
      return;
    }
    const before = db.sessions.length;
    db.sessions = db.sessions.filter((s) => s.userIdLower !== targetLower);
    const revoked = before - db.sessions.length;
    addLog(db, actor.userId, 'force_logout', target.userId, `${revoked}セッション失効`);
    saveDb(db);
    res.json({ ok: true, revoked });
  });

  // Owner/Admin app review status update (approve / hidden / rejected)
  app.patch('/api/os/owner/apps/:id', (req: Request, res: Response) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || !canDeleteApps(actor.role)) {
      res.status(403).json({ error: '権限がありません。' });
      return;
    }
    const db = loadDb();
    const appRec = db.apps.find((a) => a.id === req.params.id);
    if (!appRec) {
      res.status(404).json({ error: 'アプリが見つかりません。' });
      return;
    }
    const nextStatus = String(req.body?.reviewStatus || '');
    if (nextStatus !== 'approved' && nextStatus !== 'hidden' && nextStatus !== 'rejected') {
      res.status(400).json({ error: '無効なステータスです。' });
      return;
    }
    appRec.reviewStatus = nextStatus;
    if (typeof req.body?.reviewNote === 'string') {
      appRec.reviewNote = req.body.reviewNote.trim().slice(0, 300);
    }
    appRec.updatedAt = new Date().toISOString();
    addLog(db, actor.userId, 'app_review', appRec.id, `${appRec.name} → ${nextStatus}`);
    saveDb(db);
    res.json({ ok: true, app: appRec });
  });

  // System settings (maintenance mode, disabled apps, inviteOnly)
  app.get('/api/os/owner/settings', (req: Request, res: Response) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || !canDeleteApps(actor.role)) {
      res.status(403).json({ error: '権限がありません。' });
      return;
    }
    const db = loadDb();
    res.json({ settings: db.settings });
  });

  app.patch('/api/os/owner/settings', (req: Request, res: Response) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || !canManageUsers(actor.role)) {
      res.status(403).json({ error: 'システム設定の変更はオーナー専用です。' });
      return;
    }
    const db = loadDb();
    if (typeof req.body?.maintenanceMode === 'boolean') {
      db.settings.maintenanceMode = req.body.maintenanceMode;
      addLog(db, actor.userId, 'maintenance_toggle', 'system', req.body.maintenanceMode ? 'ON' : 'OFF');
    }
    if (typeof req.body?.maintenanceMessage === 'string') {
      db.settings.maintenanceMessage = req.body.maintenanceMessage.trim().slice(0, 200) || defaultSettings().maintenanceMessage;
    }
    if (typeof req.body?.inviteOnly === 'boolean') {
      db.settings.inviteOnly = req.body.inviteOnly;
      addLog(db, actor.userId, 'invite_only_toggle', 'system', req.body.inviteOnly ? 'ON' : 'OFF');
    }
    if (Array.isArray(req.body?.disabledApps)) {
      db.settings.disabledApps = req.body.disabledApps
        .filter((x: unknown): x is string => typeof x === 'string' && /^[a-z0-9_-]{2,40}$/i.test(x))
        .slice(0, 50);
      addLog(db, actor.userId, 'app_toggle', 'system', `無効アプリ ${db.settings.disabledApps.length}件`);
    }
    saveDb(db);
    res.json({ ok: true, settings: db.settings });
  });

  // Invite codes management
  app.get('/api/os/owner/invites', (req: Request, res: Response) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || !canManageUsers(actor.role)) {
      res.status(403).json({ error: '招待コード管理はオーナー専用です。' });
      return;
    }
    const db = loadDb();
    res.json({ invites: db.invites });
  });

  app.post('/api/os/owner/invites', (req: Request, res: Response) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || !canManageUsers(actor.role)) {
      res.status(403).json({ error: '招待コード発行はオーナー専用です。' });
      return;
    }
    const db = loadDb();
    const rawMaxUses = req.body?.maxUses;
    const parsedMaxUses =
      rawMaxUses === '' || rawMaxUses === null || typeof rawMaxUses === 'undefined'
        ? 1
        : Number(rawMaxUses);
    const maxUses =
      Number.isFinite(parsedMaxUses) && parsedMaxUses >= 0
        ? Math.min(Math.floor(parsedMaxUses), 1000)
        : 1;
    const note = String(req.body?.note || '').trim().slice(0, 80);
    const code = `KAITO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const invite: OsInviteRecord = {
      code,
      createdBy: actor.userId,
      createdAt: new Date().toISOString(),
      maxUses,
      usedCount: 0,
      active: true,
      note,
    };
    db.invites.unshift(invite);
    addLog(db, actor.userId, 'invite_create', code, note || `上限 ${maxUses || '無制限'}`);
    saveDb(db);
    res.status(201).json({ ok: true, invite });
  });

  app.delete('/api/os/owner/invites/:code', (req: Request, res: Response) => {
    const actor = getAuthenticatedUser(req);
    if (!actor || !canManageUsers(actor.role)) {
      res.status(403).json({ error: '招待コード無効化はオーナー専用です。' });
      return;
    }
    const db = loadDb();
    const code = String(req.params.code || '').trim().toUpperCase();
    const invite = db.invites.find((iv) => iv.code.toUpperCase() === code);
    if (!invite) {
      res.status(404).json({ error: '招待コードが見つかりません。' });
      return;
    }
    invite.active = false;
    addLog(db, actor.userId, 'invite_revoke', invite.code, '無効化');
    saveDb(db);
    res.json({ ok: true, invite });
  });

  // -------------------------------------------------------------------------
  // kaito-paste (temporary text/code sharing)
  // -------------------------------------------------------------------------
  app.post('/api/os/paste', (req: Request, res: Response) => {
    const db = loadDb();
    const user = getAuthenticatedUser(req);
    const title = String(req.body?.title || '').trim().slice(0, 80) || '無題メモ';
    const content = String(req.body?.content || '').slice(0, 100_000);
    const language = String(req.body?.language || 'text').trim().slice(0, 20);
    const burnAfterRead = Boolean(req.body?.burnAfterRead);
    const ttlHours = Math.min(Math.max(Number(req.body?.ttlHours) || 24, 1), 168);

    if (!content.trim()) {
      res.status(400).json({ error: 'テキストを入力してください。' });
      return;
    }
    const id = crypto.randomBytes(5).toString('base64url');
    const record: OsPasteRecord = {
      id,
      title,
      content,
      language,
      authorId: user?.userId || 'guest',
      burnAfterRead,
      views: 0,
      createdAt: new Date().toISOString(),
      expiresAt: Date.now() + ttlHours * 60 * 60 * 1000,
    };
    db.pastes.push(record);
    if (db.pastes.length > 500) db.pastes = db.pastes.slice(-500);
    saveDb(db);
    res.status(201).json({ ok: true, id, expiresAt: record.expiresAt });
  });

  app.get('/api/os/paste/:id', (req: Request, res: Response) => {
    const db = loadDb();
    const idx = db.pastes.findIndex((p) => p.id === req.params.id && p.expiresAt > Date.now());
    if (idx === -1) {
      res.status(404).json({ error: '指定されたペーストが見つからないか、有効期限が切れています。' });
      return;
    }
    const p = db.pastes[idx];
    p.views += 1;
    const payload = {
      id: p.id,
      title: p.title,
      content: p.content,
      language: p.language,
      burnAfterRead: p.burnAfterRead,
      views: p.views,
      createdAt: p.createdAt,
      expiresAt: p.expiresAt,
    };
    if (p.burnAfterRead) {
      db.pastes.splice(idx, 1);
    }
    saveDb(db);
    res.json(payload);
  });

  // -------------------------------------------------------------------------
  // kaito-drop (temporary local file sharing, max 5MB, never sent to Supabase)
  // -------------------------------------------------------------------------
  app.post('/api/os/drop', (req: Request, res: Response) => {
    const db = loadDb();
    const user = getAuthenticatedUser(req);
    const filename = String(req.body?.filename || 'file').replace(/[^A-Za-z0-9._\-\u3040-\u30ff\u4e00-\u9faf]/g, '_').slice(0, 80);
    const mimeType = String(req.body?.mimeType || 'application/octet-stream').slice(0, 80);
    const dataBase64 = String(req.body?.dataBase64 || '');
    const ttlHours = Math.min(Math.max(Number(req.body?.ttlHours) || 6, 1), 24);
    if (!dataBase64) {
      res.status(400).json({ error: 'ファイルデータがありません。' });
      return;
    }
    const approxSize = Math.floor((dataBase64.length * 3) / 4);
    if (approxSize > MAX_DROP_BYTES) {
      res.status(413).json({ error: 'ファイルサイズは5MB以下にしてください。' });
      return;
    }
    const id = crypto.randomBytes(5).toString('base64url');
    const drop: OsDropRecord = {
      id,
      filename,
      mimeType,
      size: approxSize,
      dataBase64,
      authorId: user?.userId || 'guest',
      createdAt: new Date().toISOString(),
      expiresAt: Date.now() + ttlHours * 60 * 60 * 1000,
    };
    db.drops.push(drop);
    if (db.drops.length > 40) db.drops = db.drops.slice(-40);
    saveDb(db);
    res.status(201).json({ ok: true, id, filename, size: approxSize, expiresAt: drop.expiresAt });
  });

  app.get('/api/os/drop/:id', (req: Request, res: Response) => {
    const db = loadDb();
    const drop = db.drops.find((d) => d.id === req.params.id && d.expiresAt > Date.now());
    if (!drop) {
      res.status(404).json({ error: 'ファイルが見つからないか、期限切れです。' });
      return;
    }
    res.json({
      id: drop.id,
      filename: drop.filename,
      mimeType: drop.mimeType,
      size: drop.size,
      createdAt: drop.createdAt,
      expiresAt: drop.expiresAt,
      downloadUrl: `/api/os/drop/${encodeURIComponent(drop.id)}/download`,
    });
  });

  app.get('/api/os/drop/:id/download', (req: Request, res: Response) => {
    const db = loadDb();
    const drop = db.drops.find((d) => d.id === req.params.id && d.expiresAt > Date.now());
    if (!drop) {
      res.status(404).send('Expired or not found');
      return;
    }
    const buf = Buffer.from(drop.dataBase64, 'base64');
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(drop.filename)}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buf);
  });

  // -------------------------------------------------------------------------
  // kaito-short (URL shortener)
  // -------------------------------------------------------------------------
  app.post('/api/os/short', (req: Request, res: Response) => {
    const db = loadDb();
    const user = getAuthenticatedUser(req);
    const targetUrl = String(req.body?.targetUrl || '').trim();
    if (!isSafeHttpUrl(targetUrl) || targetUrl.length > 2000) {
      res.status(400).json({ error: '有効な http:// または https:// URLを入力してください。' });
      return;
    }
    const code = crypto.randomBytes(4).toString('base64url').slice(0, 6);
    const rec: OsShortRecord = {
      code,
      targetUrl,
      authorId: user?.userId || 'guest',
      clicks: 0,
      createdAt: new Date().toISOString(),
    };
    db.shorts.unshift(rec);
    if (db.shorts.length > 1000) db.shorts = db.shorts.slice(0, 1000);
    saveDb(db);
    res.status(201).json({ ok: true, short: rec });
  });

  app.get('/api/os/shorts', (req: Request, res: Response) => {
    const db = loadDb();
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.json({ shorts: [] });
      return;
    }
    res.json({ shorts: db.shorts.filter((s) => s.authorId === user.userId).slice(0, 50) });
  });

  app.get('/s/:code', (req: Request, res: Response) => {
    const db = loadDb();
    const rec = db.shorts.find((s) => s.code === req.params.code);
    if (!rec || !isSafeHttpUrl(rec.targetUrl)) {
      res.status(404).send('短縮URLが見つかりません。');
      return;
    }
    rec.clicks += 1;
    saveDb(db);
    res.redirect(302, rec.targetUrl);
  });

  // -------------------------------------------------------------------------
  // kaito-link (Link-in-bio profile page creator)
  // -------------------------------------------------------------------------
  app.get('/api/os/link/me', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    const page = db.links.find((l) => l.authorIdLower === user.userIdLower) || null;
    res.json({ page });
  });

  app.put('/api/os/link/me', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'ログインが必要です。' });
      return;
    }
    const db = loadDb();
    const rawSlug = String(req.body?.slug || user.userIdLower).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!rawSlug || rawSlug.length < 2 || rawSlug.length > 32) {
      res.status(400).json({ error: 'スラッグは2〜32文字の半角英数字・_・-で指定してください。' });
      return;
    }
    const conflict = db.links.find((l) => l.slug === rawSlug && l.authorIdLower !== user.userIdLower);
    if (conflict) {
      res.status(409).json({ error: 'このURLスラッグは既に使われています。' });
      return;
    }
    const title = String(req.body?.title || user.username).trim().slice(0, 60);
    const bio = String(req.body?.bio || '').trim().slice(0, 300);
    const accent = /^#[0-9a-fA-F]{6}$/.test(String(req.body?.accent || '')) ? String(req.body.accent) : '#dc2626';
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems
      .slice(0, 20)
      .map((it: { label?: unknown; url?: unknown }) => ({
        label: String(it?.label || '').trim().slice(0, 60),
        url: String(it?.url || '').trim().slice(0, 500),
      }))
      .filter((it: { label: string; url: string }) => it.label && isSafeHttpUrl(it.url));

    const existing = db.links.find((l) => l.authorIdLower === user.userIdLower);
    const nowIso = new Date().toISOString();
    if (existing) {
      existing.slug = rawSlug;
      existing.title = title;
      existing.bio = bio;
      existing.accent = accent;
      existing.items = items;
      existing.updatedAt = nowIso;
      saveDb(db);
      res.json({ ok: true, page: existing });
      return;
    }
    const page: OsLinkPageRecord = {
      slug: rawSlug,
      authorIdLower: user.userIdLower,
      title,
      bio,
      accent,
      items,
      updatedAt: nowIso,
    };
    db.links.push(page);
    saveDb(db);
    res.json({ ok: true, page });
  });

  app.get('/l/:slug', (req: Request, res: Response) => {
    const db = loadDb();
    const page = db.links.find((l) => l.slug === String(req.params.slug || '').toLowerCase());
    if (!page) {
      res.status(404).send('ページが見つかりません。');
      return;
    }
    const buttons = page.items
      .map(
        (it) =>
          `<a href="${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer" style="display:block;padding:14px 18px;margin-bottom:12px;border-radius:10px;background:#16161a;border:1px solid rgba(255,255,255,0.1);color:#f4f4f5;text-decoration:none;font-weight:600;text-align:center;">${escapeHtml(it.label)}</a>`,
      )
      .join('');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html><html lang="ja"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${escapeHtml(page.title)}</title></head><body style="margin:0;min-height:100vh;background:#09090b;color:#f4f4f5;font-family:system-ui,-apple-system,sans-serif;display:flex;justify-content:center;padding:48px 16px;"><main style="width:100%;max-width:440px;"><div style="width:52px;height:4px;background:${escapeHtml(page.accent)};margin:0 auto 20px;border-radius:2px;"></div><h1 style="margin:0 0 8px;text-align:center;font-size:24px;">${escapeHtml(page.title)}</h1><p style="margin:0 0 28px;text-align:center;color:#a1a1aa;font-size:14px;line-height:1.6;">${escapeHtml(page.bio)}</p>${buttons}<p style="margin-top:36px;text-align:center;color:#52525b;font-size:12px;">kaito-link</p></main></body></html>`);
  });

  // -------------------------------------------------------------------------
  // kaito-search (privacy meta-search via DuckDuckGo HTML — zero ads/trackers)
  // -------------------------------------------------------------------------
  app.get('/api/os/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    if (!q || q.length > 200) {
      res.status(400).json({ error: '検索キーワードを入力してください。' });
      return;
    }
    try {
      const target = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`;
      const upstream = await fetch(target, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      });
      const html = await upstream.text();
      const blocks = html.split(/<div[^>]*class="[^"]*result__body[^"]*"[^>]*>/).slice(1);
      const results: Array<{ title: string; url: string; snippet: string }> = [];
      for (const blk of blocks.slice(0, 15)) {
        const anchor = blk.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
        if (!anchor) continue;
        let url = decodeHtmlEntities(anchor[1]);
        const uddgMatch = url.match(/[?&]uddg=([^&]+)/);
        if (uddgMatch) {
          try {
            url = decodeURIComponent(uddgMatch[1]);
          } catch {
            // keep original
          }
        }
        if (!isSafeHttpUrl(url)) continue;
        const title = decodeHtmlEntities(anchor[2].replace(/<[^>]+>/g, '').trim());
        const snippetMatch = blk.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|div)>/);
        const snippet = snippetMatch
          ? decodeHtmlEntities(snippetMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
          : '';
        results.push({ title, url, snippet });
      }
      res.json({ query: q, results });
    } catch {
      res.status(502).json({ error: '検索プロバイダへの接続に失敗しました。' });
    }
  });

  // -------------------------------------------------------------------------
  // kaito-wiki (Wikipedia API proxy)
  // -------------------------------------------------------------------------
  app.get('/api/os/wiki', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    const title = String(req.query.title || '').trim();
    const lang = req.query.lang === 'en' ? 'en' : 'ja';
    try {
      if (title) {
        const url = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exchars=4000&redirects=1&titles=${encodeURIComponent(title)}&format=json&origin=*`;
        const r = await fetch(url, { headers: { 'User-Agent': 'kaito-os/1.0' } });
        const data = (await r.json()) as {
          query?: { pages?: Record<string, { title?: string; extract?: string; missing?: string }> };
        };
        const pages = Object.values(data.query?.pages || {});
        const page = pages[0];
        if (!page || page.missing !== undefined) {
          res.status(404).json({ error: '記事が見つかりませんでした。' });
          return;
        }
        res.json({
          title: page.title || title,
          extract: page.extract || '',
          url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title || title)}`,
        });
        return;
      }
      if (!q) {
        res.status(400).json({ error: '検索語を入力してください。' });
        return;
      }
      const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=12&format=json&origin=*`;
      const r = await fetch(url, { headers: { 'User-Agent': 'kaito-os/1.0' } });
      const data = (await r.json()) as {
        query?: { search?: Array<{ title: string; snippet: string }> };
      };
      const items = (data.query?.search || []).map((item) => ({
        title: item.title,
        snippet: decodeHtmlEntities(item.snippet.replace(/<[^>]+>/g, '')),
      }));
      res.json({ items });
    } catch {
      res.status(502).json({ error: 'Wikipedia API への接続に失敗しました。' });
    }
  });

  // -------------------------------------------------------------------------
  // kaito-dict (Jisho.org + Free Dictionary API)
  // -------------------------------------------------------------------------
  app.get('/api/os/dict', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    if (!q || q.length > 80) {
      res.status(400).json({ error: '単語を入力してください。' });
      return;
    }
    try {
      const isEnglishOnly = /^[A-Za-z0-9\s'-]+$/.test(q);
      const tasks: Promise<unknown>[] = [
        fetch(`https://jisho.org/api/v1/search/words?keyword=${encodeURIComponent(q)}`, {
          headers: { 'User-Agent': 'kaito-os/1.0' },
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        isEnglishOnly
          ? fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(q)}`)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          : Promise.resolve(null),
      ];
      const [jishoRaw, enRaw] = (await Promise.all(tasks)) as [
        { data?: Array<{ slug: string; japanese?: Array<{ word?: string; reading?: string }>; senses?: Array<{ english_definitions?: string[]; parts_of_speech?: string[] }> }> } | null,
        Array<{ word: string; phonetic?: string; meanings?: Array<{ partOfSpeech?: string; definitions?: Array<{ definition: string; example?: string }> }> }> | null,
      ];
      const jisho = (jishoRaw?.data || []).slice(0, 8).map((d) => ({
        word: d.japanese?.[0]?.word || d.japanese?.[0]?.reading || d.slug,
        reading: d.japanese?.[0]?.reading || '',
        senses: (d.senses || []).slice(0, 4).map((s) => ({
          pos: (s.parts_of_speech || []).join(', '),
          meanings: (s.english_definitions || []).join(', '),
        })),
      }));
      const english = Array.isArray(enRaw)
        ? enRaw.slice(0, 2).map((e) => ({
            word: e.word,
            phonetic: e.phonetic || '',
            meanings: (e.meanings || []).slice(0, 4).map((m) => ({
              partOfSpeech: m.partOfSpeech || '',
              definitions: (m.definitions || []).slice(0, 3).map((d) => ({
                definition: d.definition,
                example: d.example || '',
              })),
            })),
          }))
        : [];
      res.json({ query: q, jisho, english });
    } catch {
      res.status(502).json({ error: '辞書APIへの接続に失敗しました。' });
    }
  });

  // -------------------------------------------------------------------------
  // kaito-translate (text translate, web page extract + translate, summary)
  // -------------------------------------------------------------------------
  app.post('/api/os/translate', async (req: Request, res: Response) => {
    const mode = String(req.body?.mode || 'translate');
    const sourceLang = String(req.body?.sourceLang || 'en').slice(0, 8);
    const targetLang = String(req.body?.targetLang || 'ja').slice(0, 8);
    let text = String(req.body?.text || '').trim().slice(0, 4000);
    const url = String(req.body?.url || '').trim();

    if (mode === 'webpage' && url) {
      try {
        const safeUrl = await assertSafePublicUrl(url);
        const r = await fetch(safeUrl.href, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; kaito-os/1.0)' },
        });
        const html = await r.text();
        text = decodeHtmlEntities(
          html
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' '),
        )
          .trim()
          .slice(0, 1200);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Webページの取得に失敗しました。' });
        return;
      }
    }

    if (!text) {
      res.status(400).json({ error: 'テキストまたはURLを入力してください。' });
      return;
    }

    if (mode === 'summary') {
      res.json({ result: createExtractiveSummary(text, 3), sourceText: text });
      return;
    }

    try {
      const api = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=${encodeURIComponent(sourceLang)}|${encodeURIComponent(targetLang)}`;
      const r = await fetch(api);
      const data = (await r.json()) as { responseData?: { translatedText?: string } };
      res.json({
        result: data.responseData?.translatedText || text,
        sourceText: text,
      });
    } catch {
      res.status(502).json({ error: '翻訳サービスへの接続に失敗しました。' });
    }
  });

  // -------------------------------------------------------------------------
  // kaito-mail (one-click real disposable inbox: mail.tm with Guerrilla Mail fallback)
  // -------------------------------------------------------------------------
  function htmlToPlainText(raw: string): string {
    return decodeHtmlEntities(
      raw
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|tr|li|h[1-6]|pre)>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim(),
    );
  }

  function parseMailToken(raw: string): { provider: 'mtm' | 'gm'; token: string } {
    const trimmed = raw.trim();
    if (trimmed.startsWith('gm:')) return { provider: 'gm', token: trimmed.slice(3) };
    if (trimmed.startsWith('mtm:')) return { provider: 'mtm', token: trimmed.slice(4) };
    return { provider: 'mtm', token: trimmed };
  }

  app.post('/api/os/mail/create', async (_req: Request, res: Response) => {
    // 1) Try mail.tm first (fast 3s timeout)
    try {
      const domRes = await fetch('https://api.mail.tm/domains', { signal: AbortSignal.timeout(3000) });
      if (domRes.ok) {
        const domData = (await domRes.json()) as { 'hydra:member'?: Array<{ domain: string; isActive?: boolean }> };
        const domain = (domData['hydra:member'] || []).find((d) => d.isActive !== false)?.domain;
        if (domain) {
          const local = `kaito${crypto.randomBytes(4).toString('hex')}`;
          const address = `${local}@${domain}`;
          const password = crypto.randomBytes(12).toString('base64url');
          const accRes = await fetch('https://api.mail.tm/accounts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ address, password }),
            signal: AbortSignal.timeout(4000),
          });
          if (accRes.ok) {
            const tokRes = await fetch('https://api.mail.tm/token', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ address, password }),
              signal: AbortSignal.timeout(4000),
            });
            if (tokRes.ok) {
              const tokData = (await tokRes.json()) as { token?: string };
              if (tokData.token) {
                res.json({ address, mailToken: `mtm:${tokData.token}`, provider: 'mail.tm' });
                return;
              }
            }
          }
        }
      }
    } catch {
      // Fall through to Guerrilla Mail
    }

    // 2) Fallback: Guerrilla Mail public API (no API key or domain required)
    try {
      const gmRes = await fetch('https://api.guerrillamail.com/ajax.php?f=get_email_address', {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (!gmRes.ok) throw new Error('一時メールサーバーへ接続できませんでした。');
      const gmData = (await gmRes.json()) as { email_addr?: string; sid_token?: string };
      if (!gmData.email_addr || !gmData.sid_token) {
        throw new Error('一時メールアドレスを発行できませんでした。');
      }
      res.json({
        address: gmData.email_addr,
        mailToken: `gm:${gmData.sid_token}`,
        provider: 'guerrillamail',
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : '一時メール作成に失敗しました。',
      });
    }
  });

  app.post('/api/os/mail/login', async (req: Request, res: Response) => {
    const body = (req.body || {}) as { address?: string; password?: string };
    const rawAddress = String(body.address || '').trim();
    const password = String(body.password || '');

    if (!rawAddress) {
      res.status(400).json({ error: 'メールアドレスまたは受信IDを入力してください。' });
      return;
    }

    const lower = rawAddress.toLowerCase();
    const gmDomains = [
      '@guerrillamail.com',
      '@guerrillamailblock.com',
      '@sharklasers.com',
      '@guerrillamail.info',
      '@guerrillamail.biz',
      '@guerrillamail.de',
      '@guerrillamail.net',
      '@guerrillamail.org',
      '@grr.la',
      '@spam4.me',
      '@pokemail.net',
    ];
    const isGm = !rawAddress.includes('@') || gmDomains.some((d) => lower.endsWith(d));

    // Guerrilla Mail login (username / address, no password required)
    if (isGm || !password) {
      const localPart = (rawAddress.split('@')[0] || '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 48);
      if (!localPart) {
        res.status(400).json({ error: '有効な英数字のメールアドレスまたはIDを入力してください。' });
        return;
      }
      try {
        const gmRes = await fetch(
          `https://api.guerrillamail.com/ajax.php?f=set_email_user&email_user=${encodeURIComponent(localPart)}`,
          {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(6000),
          },
        );
        if (!gmRes.ok) throw new Error('メールサーバーへのログインに失敗しました。');
        const gmData = (await gmRes.json()) as { email_addr?: string; sid_token?: string; alias_error?: string };
        if (!gmData.email_addr || !gmData.sid_token) {
          throw new Error(gmData.alias_error || 'ログインできませんでした。');
        }
        res.json({
          address: gmData.email_addr,
          mailToken: `gm:${gmData.sid_token}`,
          provider: 'guerrillamail',
        });
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'メールログインに失敗しました。',
        });
      }
      return;
    }

    // mail.tm login (email + password)
    try {
      const tokRes = await fetch('https://api.mail.tm/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: rawAddress, password }),
        signal: AbortSignal.timeout(5000),
      });
      if (!tokRes.ok) {
        res.status(401).json({ error: 'メールアドレスまたはパスワードが正しくありません。' });
        return;
      }
      const tokData = (await tokRes.json()) as { token?: string };
      if (!tokData.token) {
        res.status(401).json({ error: 'ログインできませんでした。' });
        return;
      }
      res.json({
        address: rawAddress,
        mailToken: `mtm:${tokData.token}`,
        provider: 'mail.tm',
      });
    } catch {
      res.status(502).json({ error: 'mail.tm への接続に失敗しました。' });
    }
  });

  app.get('/api/os/mail/messages', async (req: Request, res: Response) => {
    const rawToken = String(req.headers['x-mail-token'] || '').trim();
    if (!rawToken) {
      res.status(400).json({ error: '先に一時メールアドレスを作成してください。' });
      return;
    }
    const { provider, token } = parseMailToken(rawToken);

    if (provider === 'gm') {
      try {
        const url = `https://api.guerrillamail.com/ajax.php?f=get_email_list&offset=0&sid_token=${encodeURIComponent(token)}`;
        const r = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(6000),
        });
        if (!r.ok) {
          res.status(r.status).json({ error: '受信トレイを取得できませんでした。' });
          return;
        }
        const data = (await r.json()) as {
          list?: Array<{
            mail_id?: string | number;
            mail_from?: string;
            mail_subject?: string;
            mail_excerpt?: string;
            mail_date?: string;
            mail_timestamp?: string | number;
            mail_read?: string | number;
          }>;
        };
        const messages = (Array.isArray(data.list) ? data.list : []).map((m) => ({
          id: String(m.mail_id ?? ''),
          from: m.mail_from || '',
          subject: decodeHtmlEntities(m.mail_subject || '(件名なし)'),
          intro: htmlToPlainText(m.mail_excerpt || ''),
          createdAt: m.mail_timestamp
            ? new Date(Number(m.mail_timestamp) * 1000).toISOString()
            : m.mail_date || '',
          seen: Number(m.mail_read) === 1,
        }));
        res.json({ messages });
      } catch {
        res.status(502).json({ error: '受信トレイへの接続に失敗しました。' });
      }
      return;
    }

    try {
      const r = await fetch('https://api.mail.tm/messages', {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) {
        res.status(r.status).json({ error: '受信トレイを取得できませんでした。' });
        return;
      }
      const data = (await r.json()) as {
        'hydra:member'?: Array<{
          id: string;
          from?: { address?: string; name?: string };
          subject?: string;
          intro?: string;
          createdAt?: string;
          seen?: boolean;
        }>;
      };
      const messages = (data['hydra:member'] || []).map((m) => ({
        id: m.id,
        from: m.from?.name ? `${m.from.name} <${m.from.address || ''}>` : m.from?.address || '',
        subject: m.subject || '(件名なし)',
        intro: m.intro || '',
        createdAt: m.createdAt || '',
        seen: Boolean(m.seen),
      }));
      res.json({ messages });
    } catch {
      res.status(502).json({ error: '受信トレイへの接続に失敗しました。' });
    }
  });

  app.get('/api/os/mail/message/:id', async (req: Request, res: Response) => {
    const rawToken = String(req.headers['x-mail-token'] || '').trim();
    const id = String(req.params.id || '').trim();
    if (!rawToken || !/^[A-Za-z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'リクエストが不正です。' });
      return;
    }
    const { provider, token } = parseMailToken(rawToken);

    if (provider === 'gm') {
      try {
        const url = `https://api.guerrillamail.com/ajax.php?f=fetch_email&email_id=${encodeURIComponent(id)}&sid_token=${encodeURIComponent(token)}`;
        const r = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(6000),
        });
        if (!r.ok) {
          res.status(404).json({ error: 'メールが見つかりません。' });
          return;
        }
        const m = (await r.json()) as {
          mail_id?: string | number;
          mail_from?: string;
          mail_subject?: string;
          mail_body?: string;
          mail_date?: string;
          mail_timestamp?: string | number;
        };
        res.json({
          id: String(m.mail_id ?? id),
          from: m.mail_from || '',
          subject: decodeHtmlEntities(m.mail_subject || '(件名なし)'),
          text: htmlToPlainText(m.mail_body || ''),
          createdAt: m.mail_timestamp
            ? new Date(Number(m.mail_timestamp) * 1000).toISOString()
            : m.mail_date || '',
        });
      } catch {
        res.status(502).json({ error: 'メール本文の取得に失敗しました。' });
      }
      return;
    }

    try {
      const r = await fetch(`https://api.mail.tm/messages/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) {
        res.status(404).json({ error: 'メールが見つかりません。' });
        return;
      }
      const m = (await r.json()) as {
        id: string;
        from?: { address?: string; name?: string };
        subject?: string;
        text?: string;
        html?: string[];
        createdAt?: string;
      };
      const fallbackText =
        m.text ||
        (Array.isArray(m.html) ? htmlToPlainText(m.html.join('\n')) : '');
      res.json({
        id: m.id,
        from: m.from?.name ? `${m.from.name} <${m.from.address || ''}>` : m.from?.address || '',
        subject: m.subject || '(件名なし)',
        text: fallbackText,
        createdAt: m.createdAt || '',
      });
    } catch {
      res.status(502).json({ error: 'メール本文の取得に失敗しました。' });
    }
  });
}
