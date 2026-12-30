import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  Download,
  FileText,
  Flag,
  Forward,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  MessagesSquare,
  MoreHorizontal,
  Paperclip,
  Phone,
  Plus,
  RefreshCw,
  Reply,
  Scan,
  Search,
  Send,
  Settings,
  ShieldAlert,
  Smile,
  TextSelect,
  Trash2,
  User as UserIcon,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { ActiveService } from '../App';
import { isGasRuntime } from '../utils/runtime';

interface LineAppProps {
  activeApp: ActiveService;
  onSwitchApp: (app: ActiveService) => void;
}

type SupportedDevice = 'ANDROIDSECONDARY' | 'DESKTOPMAC' | 'DESKTOPWIN' | 'IOSIPAD';
type LoginTab = 'qr' | 'password' | 'token';
type MainTab = 'friends' | 'chats';

interface LineProfile {
  mid: string;
  displayName: string;
  statusMessage: string;
  picturePath?: string;
  pictureUrl: string;
}

interface LineFriend {
  mid: string;
  displayName: string;
  statusMessage: string;
  pictureUrl: string;
}

interface LineChat {
  mid: string;
  name: string;
  type: 'group' | 'direct' | 'square';
  memberCount?: number;
  lastMessage: string;
  lastTime: number;
  unreadCount: number;
  pictureUrl: string;
}

interface StickerItem {
  id: string;
  url: string;
  fallbackUrl: string;
}

interface StickerPackage {
  packageId: string;
  version: string;
  title: string;
  tabIconUrl: string;
  isDefault?: boolean;
  stickers: StickerItem[];
}

interface LineSticon {
  start: number;
  end: number;
  url: string;
  fallbackUrl: string;
  alt: string;
}

type ReactionKey = 'NICE' | 'LOVE' | 'FUN' | 'AMAZING' | 'SAD' | 'OMG';

const REACTION_LIST: Array<{ key: ReactionKey; label: string }> = [
  { key: 'NICE', label: 'いいね' },
  { key: 'LOVE', label: 'ラブ' },
  { key: 'FUN', label: '笑い' },
  { key: 'AMAZING', label: 'お願い・感動' },
  { key: 'SAD', label: '悲しい' },
  { key: 'OMG', label: '驚き' },
];

function LineReactionFace({ type, size = 34 }: { type: ReactionKey; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="block shrink-0">
      <circle cx="20" cy="20" r="18" fill="#FFFFFF" stroke="#222224" strokeWidth="2.2" />
      {type === 'NICE' && (
        <>
          <rect x="11" y="13" width="7" height="5" rx="1.2" fill="#222224" />
          <rect x="22" y="13" width="7" height="5" rx="1.2" fill="#222224" />
          <line x1="18" y1="15.5" x2="22" y2="15.5" stroke="#222224" strokeWidth="1.8" />
          <path d="M13 24c2.2 3.4 11.8 3.4 14 0" fill="none" stroke="#222224" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M7.5 23.5c-1.8 0-2.5 1.4-2.5 2.8v6c0 1.4 1 2.2 2.4 2.2h3.6c1.5 0 2.5-1 2.5-2.5v-5.2c0-1.6-1-2.5-2.4-2.5h-.8l.7-3.1c.2-1-.4-1.9-1.4-2-1 0-1.7.7-1.9 1.7l-.5 2.6h-.7z" fill="#FFFFFF" stroke="#222224" strokeWidth="1.8" strokeLinejoin="round" />
        </>
      )}
      {type === 'LOVE' && (
        <>
          <path d="M14 19.5c-3.8-2.4-5.4-4.7-4.5-6.9.8-2 3.2-2.2 4.5-.6 1.3-1.6 3.7-1.4 4.5.6.9 2.2-.7 4.5-4.5 6.9z" fill="#E11D48" />
          <path d="M26 19.5c-3.8-2.4-5.4-4.7-4.5-6.9.8-2 3.2-2.2 4.5-.6 1.3-1.6 3.7-1.4 4.5.6.9 2.2-.7 4.5-4.5 6.9z" fill="#E11D48" />
          <path d="M14.5 23h11c0 5-2.5 8.5-5.5 8.5S14.5 28 14.5 23z" fill="#F43F5E" stroke="#222224" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M15.6 25.5h8.8" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {type === 'FUN' && (
        <>
          <path d="M10.5 13.5l5.5 2.8-5.5 2.7" fill="none" stroke="#222224" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M29.5 13.5L24 16.3l5.5 2.7" fill="none" stroke="#222224" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 22.5h14c0 5.5-3.1 9-7 9s-7-3.5-7-9z" fill="#F43F5E" stroke="#222224" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M14.2 25h11.6" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {type === 'AMAZING' && (
        <>
          <ellipse cx="14.5" cy="17" rx="3" ry="3.4" fill="#222224" />
          <ellipse cx="25.5" cy="17" rx="3" ry="3.4" fill="#222224" />
          <circle cx="13.5" cy="15.8" r="1.2" fill="#FFFFFF" />
          <circle cx="24.5" cy="15.8" r="1.2" fill="#FFFFFF" />
          <circle cx="11" cy="22.5" r="2.2" fill="#FDA4AF" opacity="0.7" />
          <circle cx="29" cy="22.5" r="2.2" fill="#FDA4AF" opacity="0.7" />
          <path d="M17.5 23.5c1.3 1.2 3.7 1.2 5 0" fill="none" stroke="#222224" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M17 31.5l1.5-5c.3-1 1.5-1.4 2.2-.8l.7.6.7-.6c.7-.6 1.9-.2 2.2.8l1.5 5" fill="#FFFFFF" stroke="#222224" strokeWidth="1.7" strokeLinejoin="round" />
        </>
      )}
      {type === 'SAD' && (
        <>
          <path d="M11 13.5c1.5-.8 3.5-1.2 5-.8" fill="none" stroke="#222224" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M29 13.5c-1.5-.8-3.5-1.2-5-.8" fill="none" stroke="#222224" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="14.5" cy="18" r="2.4" fill="#222224" />
          <circle cx="25.5" cy="18" r="2.4" fill="#222224" />
          <path d="M12.5 21.5c-1.8 1.5-2.6 3.5-1.6 4.7 1 1.2 3 .8 4-.8l.2-.4" fill="#38BDF8" />
          <path d="M27.5 21.5c1.8 1.5 2.6 3.5 1.6 4.7-1 1.2-3 .8-4-.8l-.2-.4" fill="#38BDF8" />
          <path d="M15.5 27.5c2-2.2 7-2.2 9 0" fill="none" stroke="#222224" strokeWidth="2.1" strokeLinecap="round" />
        </>
      )}
      {type === 'OMG' && (
        <>
          <ellipse cx="14.5" cy="15.5" rx="3.4" ry="4.4" fill="#FFFFFF" stroke="#222224" strokeWidth="1.8" />
          <ellipse cx="25.5" cy="15.5" rx="3.4" ry="4.4" fill="#FFFFFF" stroke="#222224" strokeWidth="1.8" />
          <circle cx="14.5" cy="15.5" r="1.4" fill="#222224" />
          <circle cx="25.5" cy="15.5" r="1.4" fill="#222224" />
          <ellipse cx="20" cy="27.5" rx="4.2" ry="5.6" fill="#E11D48" stroke="#222224" strokeWidth="1.8" />
        </>
      )}
    </svg>
  );
}

interface LineMessage {
  id: string;
  from: string;
  senderName?: string;
  senderPictureUrl?: string;
  text: string;
  contentType: string;
  kind?: 'text' | 'image' | 'video' | 'audio' | 'file' | 'sticker' | 'location' | 'call' | 'system' | 'encrypted';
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
  sticons?: LineSticon[];
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isSafeMediaUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/api/line/media?')) return true;
  if (url.startsWith('https://stickershop.line-scdn.net/')) return true;
  return false;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const URL_MATCH_RE = /(https?:\/\/[^\s<>"'」』）】〉》]+)/g;

function renderLinkifiedSlice(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(URL_MATCH_RE);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^https?:\/\//i.test(part)) {
      // Strip trailing punctuation often attached to Japanese/English prose
      const trimmed = part.replace(/[.,!?:;)]+$/, '');
      const trailing = part.slice(trimmed.length);
      if (trimmed && isSafeHttpUrl(trimmed)) {
        return (
          <React.Fragment key={`${keyPrefix}-u-${idx}`}>
            <a
              href={trimmed}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-current/60 underline-offset-2 hover:opacity-80 break-all"
            >
              {trimmed}
            </a>
            {trailing}
          </React.Fragment>
        );
      }
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

function SticonInline({ sticon }: { sticon: LineSticon }) {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'text'>('primary');
  const src = stage === 'primary' ? sticon.url : sticon.fallbackUrl;
  if (stage === 'text' || !isSafeMediaUrl(src)) {
    return <>{sticon.alt}</>;
  }
  return (
    <img
      src={src}
      alt={sticon.alt}
      title={sticon.alt}
      loading="lazy"
      onError={() => setStage((s) => (s === 'primary' ? 'fallback' : 'text'))}
      className="mx-[1px] inline-block h-[1.3em] w-[1.3em] align-[-0.24em] object-contain"
    />
  );
}

function MessageTextContent({ text, sticons }: { text: string; sticons?: LineSticon[] }) {
  if (!sticons || sticons.length === 0) {
    return <>{renderLinkifiedSlice(text, 'msg')}</>;
  }
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  sticons.forEach((s, idx) => {
    if (s.start < cursor || s.end > text.length || s.end <= s.start) return;
    if (s.start > cursor) {
      nodes.push(...renderLinkifiedSlice(text.slice(cursor, s.start), `seg-${idx}`));
    }
    nodes.push(<SticonInline key={`stk-${idx}-${s.start}`} sticon={s} />);
    cursor = s.end;
  });
  if (cursor < text.length) {
    nodes.push(...renderLinkifiedSlice(text.slice(cursor), 'tail'));
  }
  return <>{nodes}</>;
}

function StickerImage({
  url,
  fallbackUrl,
  isMyMessage,
}: {
  url?: string;
  fallbackUrl?: string;
  isMyMessage: boolean;
}) {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'text'>('primary');
  const src = stage === 'primary' ? url : fallbackUrl;
  if (stage === 'text' || !isSafeMediaUrl(src)) {
    return (
      <span
        className={`inline-block rounded-2xl px-3.5 py-2 text-[13px] font-medium text-[#4B5563] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
          isMyMessage ? 'bg-[#8DE055]' : 'bg-white'
        }`}
      >
        [スタンプ]
      </span>
    );
  }
  return (
    <img
      src={src}
      alt="スタンプ"
      loading="lazy"
      onError={() =>
        setStage((s) => (s === 'primary' && fallbackUrl ? 'fallback' : 'text'))
      }
      className="h-28 w-28 object-contain drop-shadow-sm"
    />
  );
}

function StickerTabIcon({ pkg }: { pkg: StickerPackage }) {
  const [failed, setFailed] = useState(false);
  if (failed || !isSafeMediaUrl(pkg.tabIconUrl)) {
    return (
      <span className="max-w-[56px] truncate text-[10px] font-semibold">
        {pkg.title.slice(0, 4)}
      </span>
    );
  }
  return (
    <img
      src={pkg.tabIconUrl}
      alt={pkg.title}
      title={pkg.title}
      onError={() => setFailed(true)}
      className="h-7 w-7 object-contain"
    />
  );
}

function StickerTile({
  item,
  sending,
  disabled,
  onPick,
}: {
  item: StickerItem;
  sending: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'failed'>('primary');
  const src = stage === 'primary' ? item.url : item.fallbackUrl;
  if (stage === 'failed' || !isSafeMediaUrl(src)) {
    return null;
  }
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPick}
      className="relative flex aspect-square items-center justify-center rounded-xl p-1.5 transition-colors hover:bg-[#F3F4F6] active:scale-95 disabled:opacity-50 cursor-pointer"
      aria-label="スタンプを送信"
    >
      <img
        src={src}
        alt="スタンプ"
        loading="lazy"
        onError={() =>
          setStage((s) => (s === 'primary' && item.fallbackUrl ? 'fallback' : 'failed'))
        }
        className="h-full w-full object-contain"
      />
      {sending && (
        <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/70">
          <Loader2 className="h-4 w-4 animate-spin text-[#06C755]" />
        </span>
      )}
    </button>
  );
}

function MediaImage({
  mediaUrl,
  downloadUrl,
  fileName,
  isMyMessage,
  onOpen,
}: {
  mediaUrl?: string;
  downloadUrl?: string;
  fileName?: string;
  isMyMessage: boolean;
  onOpen: () => void;
}) {
  const [stage, setStage] = useState<'preview' | 'full' | 'failed'>('preview');
  const src = stage === 'preview' ? mediaUrl : downloadUrl;
  if (stage === 'failed' || !isSafeMediaUrl(src)) {
    return (
      <div
        className={`flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs text-[#4B5563] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
          isMyMessage ? 'bg-[#8DE055]' : 'bg-white'
        }`}
      >
        <ImageIcon className="h-4 w-4 shrink-0 opacity-70" />
        <span>画像を読み込めませんでした</span>
        {isSafeMediaUrl(downloadUrl) && (
          <a
            href={downloadUrl}
            download={fileName || 'image.jpg'}
            className="ml-1 underline font-semibold text-[#047857]"
          >
            保存
          </a>
        )}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className="overflow-hidden rounded-2xl bg-white/80 shadow-sm cursor-pointer"
    >
      <img
        src={src}
        alt="送信画像"
        className="max-h-64 max-w-[240px] object-cover"
        loading="lazy"
        onError={() =>
          setStage((s) => (s === 'preview' && isSafeMediaUrl(downloadUrl) ? 'full' : 'failed'))
        }
      />
    </button>
  );
}

function VideoBubble({
  mediaUrl,
  downloadUrl,
  isMyMessage,
}: {
  mediaUrl?: string;
  downloadUrl: string;
  isMyMessage: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs text-[#111827] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
          isMyMessage ? 'bg-[#8DE055]' : 'bg-white'
        }`}
      >
        <Video className="h-4 w-4 shrink-0 opacity-75" />
        <span>動画を再生できませんでした</span>
        <a
          href={downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          download="video.mp4"
          className="ml-1 inline-flex items-center gap-1 rounded-md bg-black/10 px-2 py-1 font-semibold hover:bg-black/20"
        >
          <Download className="h-3.5 w-3.5" />
          開く
        </a>
      </div>
    );
  }
  return (
    <div
      className={`overflow-hidden rounded-2xl shadow-sm ${
        isMyMessage ? 'bg-[#8DE055]' : 'bg-white'
      }`}
    >
      <video
        src={downloadUrl}
        poster={isSafeMediaUrl(mediaUrl) ? mediaUrl : undefined}
        controls
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
        className="max-h-64 max-w-[260px] bg-black/90"
      />
    </div>
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました。'));
    reader.readAsDataURL(file);
  });
}

const SESSION_KEY = 'kaito_line_session_v1';

const DEVICE_OPTIONS: Array<{ id: SupportedDevice; label: string }> = [
  { id: 'ANDROIDSECONDARY', label: 'Android サブ端末枠 (推奨・スマホ/PC併用可)' },
  { id: 'DESKTOPMAC', label: 'Mac デスクトップ版 LINE' },
  { id: 'DESKTOPWIN', label: 'Windows デスクトップ版 LINE' },
  { id: 'IOSIPAD', label: 'iPad サブ端末枠 LINE' },
];

function LineLogoMark({ size = 36 }: { size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-xl bg-[#06C755] shadow-sm"
      style={{ width: size, height: size }}
    >
      <svg
        width={Math.round(size * 0.78)}
        height={Math.round(size * 0.78)}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20 6C11.716 6 5 11.462 5 18.2c0 6.038 5.335 11.095 12.54 12.04.488.105 1.153.322 1.321.74.151.379.099.973.049 1.356l-.213 1.284c-.065.379-.301 1.483 1.298.809 1.6-.674 8.63-5.083 11.774-8.704C33.947 23.33 35 20.9 35 18.2 35 11.462 28.284 6 20 6Z"
          fill="#FFFFFF"
        />
        <text
          x="20"
          y="21.5"
          textAnchor="middle"
          fill="#06C755"
          fontSize="9.2"
          fontWeight="800"
          fontFamily="Arial, Helvetica, sans-serif"
          letterSpacing="-0.3"
        >
          LINE
        </text>
      </svg>
    </div>
  );
}

function Avatar({
  src,
  name,
  size = 40,
  isGroup = false,
}: {
  src?: string;
  name: string;
  size?: number;
  isGroup?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const initial = (name || '?').trim().slice(0, 1).toUpperCase();

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        onError={() => setFailed(true)}
        className="shrink-0 rounded-full object-cover bg-[#E5E7EB]"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none ${
        isGroup ? 'bg-[#5B87B2]' : 'bg-[#8FA3B8]'
      }`}
      style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.4)) }}
      aria-hidden="true"
    >
      {isGroup ? <Users className="h-[48%] w-[48%]" /> : initial}
    </div>
  );
}

function formatMessageTime(ts: number): string {
  if (!ts) return '';
  const ms = ts < 1e12 ? ts * 1000 : ts;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatChatListTime(ts: number): string {
  if (!ts) return '';
  const ms = ts < 1e12 ? ts * 1000 : ts;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  ) {
    return formatMessageTime(ts);
  }
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function ServiceSwitcher(_props: {
  activeApp: ActiveService;
  onSwitchApp: (app: ActiveService) => void;
}) {
  return null;
}

export default function LineApp({ activeApp, onSwitchApp }: LineAppProps) {
  const isGas = isGasRuntime();

  const [sessionId, setSessionId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.sessionStorage.getItem(SESSION_KEY) || '';
    } catch {
      return '';
    }
  });
  const [profile, setProfile] = useState<LineProfile | null>(null);
  const [restoringSession, setRestoringSession] = useState<boolean>(() => Boolean(sessionId));

  // Login screen state
  const [device, setDevice] = useState<SupportedDevice>('ANDROIDSECONDARY');
  const [loginTab, setLoginTab] = useState<LoginTab>('qr');
  const [qrUrl, setQrUrl] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrExpiresAt, setQrExpiresAt] = useState<number>(0);
  const [qrRemainingSec, setQrRemainingSec] = useState<number>(0);
  const [copiedQrLink, setCopiedQrLink] = useState<boolean>(false);
  const [qrStatus, setQrStatus] = useState<'idle' | 'loading' | 'ready' | 'pincode' | 'error'>('idle');
  const [qrStatusText, setQrStatusText] = useState<string>('スマホのLINEアプリでQRコードを読み取ってください');
  const [qrErrorCode, setQrErrorCode] = useState<string>('');
  const [qrPin, setQrPin] = useState<string>('');
  const [qrLoginId, setQrLoginId] = useState<string>('');

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [pwLoading, setPwLoading] = useState<boolean>(false);
  const [pwPin, setPwPin] = useState<string>('');
  const [pwError, setPwError] = useState<string>('');

  const [tokenInput, setTokenInput] = useState<string>('');
  const [tokenLoading, setTokenLoading] = useState<boolean>(false);
  const [tokenError, setTokenError] = useState<string>('');

  // Main client state
  const [mainTab, setMainTab] = useState<MainTab>('chats');
  const [chatFilter, setChatFilter] = useState<'all' | 'direct' | 'group' | 'square'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [friends, setFriends] = useState<LineFriend[]>([]);
  const [chats, setChats] = useState<LineChat[]>([]);
  const [serverTotalUnread, setServerTotalUnread] = useState<number | null>(null);
  const [activeChat, setActiveChat] = useState<{
    mid: string;
    name: string;
    type: 'group' | 'direct' | 'square';
    memberCount?: number;
    pictureUrl: string;
  } | null>(null);
  const [messages, setMessages] = useState<LineMessage[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [composerText, setComposerText] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [pendingAttachment, setPendingAttachment] = useState<{
    file: File;
    kind: 'image' | 'video' | 'file';
    previewUrl?: string;
  } | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<{ url: string; downloadUrl?: string; name: string } | null>(null);
  const [chatError, setChatError] = useState<string>('');

  // Sticker picker state
  const [stickerOpen, setStickerOpen] = useState<boolean>(false);
  const [stickerPackages, setStickerPackages] = useState<StickerPackage[]>([]);
  const [stickerSource, setStickerSource] = useState<'owned' | 'mixed' | 'default' | ''>('');
  const [activeStickerPkgId, setActiveStickerPkgId] = useState<string>('');
  const [loadingStickers, setLoadingStickers] = useState<boolean>(false);
  const [stickerError, setStickerError] = useState<string>('');
  const [sendingStickerId, setSendingStickerId] = useState<string>('');
  const [showAddStickerPkg, setShowAddStickerPkg] = useState<boolean>(false);
  const [addStickerPkgInput, setAddStickerPkgInput] = useState<string>('');
  const [addingStickerPkg, setAddingStickerPkg] = useState<boolean>(false);

  // Message action menu, reply, reactions, forward, partial copy, screenshot card
  const [actionMenuMsg, setActionMenuMsg] = useState<LineMessage | null>(null);
  const [replyingTo, setReplyingTo] = useState<LineMessage | null>(null);
  const [partialCopyText, setPartialCopyText] = useState<string | null>(null);
  const [forwardMsg, setForwardMsg] = useState<LineMessage | null>(null);
  const [forwardQuery, setForwardQuery] = useState<string>('');
  const [forwardingTo, setForwardingTo] = useState<string>('');
  const [screenshotMsg, setScreenshotMsg] = useState<LineMessage | null>(null);
  const [toastText, setToastText] = useState<string>('');
  const [hiddenMsgIds, setHiddenMsgIds] = useState<Set<string>>(() => new Set());

  // Session export modal
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [sessionExportJson, setSessionExportJson] = useState<string>('');
  const [sessionAccessToken, setSessionAccessToken] = useState<string>('');
  const [copiedExport, setCopiedExport] = useState<boolean>(false);
  const [copiedToken, setCopiedToken] = useState<boolean>(false);

  const msgEndRef = useRef<HTMLDivElement | null>(null);
  const qrPollRef = useRef<number | null>(null);
  const pwPollRef = useRef<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const saveSession = useCallback((sid: string, nextProfile: LineProfile) => {
    setSessionId(sid);
    setProfile(nextProfile);
    try {
      window.sessionStorage.setItem(SESSION_KEY, sid);
    } catch {
      // ignore
    }
  }, []);

  const clearSession = useCallback(() => {
    setSessionId('');
    setProfile(null);
    setFriends([]);
    setChats([]);
    setServerTotalUnread(null);
    setActiveChat(null);
    setMessages([]);
    setStickerOpen(false);
    setStickerPackages([]);
    setStickerSource('');
    setActiveStickerPkgId('');
    setSettingsOpen(false);
    setSessionExportJson('');
    setSessionAccessToken('');
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const stopPolling = useCallback(() => {
    if (qrPollRef.current !== null) {
      window.clearInterval(qrPollRef.current);
      qrPollRef.current = null;
    }
    if (pwPollRef.current !== null) {
      window.clearInterval(pwPollRef.current);
      pwPollRef.current = null;
    }
  }, []);

  useEffect(() => () => stopPolling(), [stopPolling]);

  // Verify existing sessionStorage session on mount
  useEffect(() => {
    if (isGas || !sessionId || profile) {
      setRestoringSession(false);
      return;
    }
    let cancelled = false;
    setRestoringSession(true);
    fetch('/api/line/session', {
      headers: { 'x-line-session': sessionId },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('expired');
        return (await res.json()) as { profile: LineProfile; sessionExport?: unknown };
      })
      .then((data) => {
        if (cancelled) return;
        setProfile(data.profile);
        if (data.sessionExport) {
          setSessionExportJson(JSON.stringify(data.sessionExport, null, 2));
          const tok = (data.sessionExport as { accessToken?: string }).accessToken;
          if (typeof tok === 'string') setSessionAccessToken(tok);
        }
      })
      .catch(() => {
        if (cancelled) return;
        clearSession();
      })
      .finally(() => {
        if (!cancelled) setRestoringSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clearSession, isGas, profile, sessionId]);

  const startQrLogin = useCallback(async (force = false) => {
    if (isGas) return;
    stopPolling();
    setQrUrl('');
    setQrDataUrl('');
    setQrExpiresAt(0);
    setQrRemainingSec(0);
    setCopiedQrLink(false);
    setQrPin('');
    setQrErrorCode('');
    setQrStatus('loading');
    setQrStatusText('QRコードを発行しています...');
    try {
      const res = await fetch('/api/line/login/qr/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device, force }),
      });
      const data = (await res.json()) as { loginId?: string; expiresAt?: number; error?: string };
      if (!res.ok || !data.loginId) {
        throw new Error(data.error || 'QRログインの開始に失敗しました。');
      }
      const id = data.loginId;
      setQrLoginId(id);
      if (data.expiresAt) setQrExpiresAt(data.expiresAt);

      const poll = async () => {
        try {
          const stRes = await fetch(`/api/line/login/qr/status?loginId=${encodeURIComponent(id)}`);
          const st = (await stRes.json()) as {
            status?: string;
            qrUrl?: string;
            qrDataUrl?: string;
            expiresAt?: number;
            pincode?: string;
            sessionId?: string;
            profile?: LineProfile;
            error?: string;
            errorCode?: string;
          };
          if (!stRes.ok) {
            stopPolling();
            setQrStatus('error');
            setQrExpiresAt(0);
            setQrStatusText(st.error || 'QRセッションが期限切れです。');
            return;
          }
          if (st.qrUrl) setQrUrl(st.qrUrl);
          if (st.expiresAt) setQrExpiresAt(st.expiresAt);
          if (st.status === 'qr_ready' && st.qrDataUrl) {
            setQrDataUrl(st.qrDataUrl);
            setQrStatus('ready');
            setQrStatusText('スマホのLINEアプリでQRコードを読み取ってください');
          } else if (st.status === 'pincode' && st.pincode) {
            setQrPin(st.pincode);
            setQrStatus('pincode');
            setQrStatusText('スマホのLINEアプリに下の認証番号を入力してください');
          } else if (st.status === 'success' && st.sessionId && st.profile) {
            stopPolling();
            saveSession(st.sessionId, st.profile);
          } else if (st.status === 'error') {
            stopPolling();
            setQrStatus('error');
            setQrExpiresAt(0);
            setQrErrorCode(st.errorCode || '');
            setQrStatusText(st.error || 'QRログインに失敗しました。');
          }
        } catch {
          // retry next tick
        }
      };

      void poll();
      qrPollRef.current = window.setInterval(() => {
        void poll();
      }, 1500);
    } catch (err) {
      setQrStatus('error');
      setQrStatusText(err instanceof Error ? err.message : 'QRログインの開始に失敗しました。');
    }
  }, [device, isGas, saveSession, stopPolling]);

  // Auto-generate QR when on QR tab and not logged in
  useEffect(() => {
    if (isGas || restoringSession || profile) return;
    if (loginTab === 'qr' && qrStatus === 'idle' && !qrLoginId) {
      void startQrLogin();
    }
  }, [isGas, loginTab, profile, qrLoginId, qrStatus, restoringSession, startQrLogin]);

  // Live countdown timer for active QR session
  useEffect(() => {
    if (!qrExpiresAt || profile || (qrStatus !== 'ready' && qrStatus !== 'pincode')) {
      setQrRemainingSec(0);
      return;
    }
    const tick = () => {
      setQrRemainingSec(Math.max(0, Math.ceil((qrExpiresAt - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [profile, qrExpiresAt, qrStatus]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwPin('');
    setPwLoading(true);
    stopPolling();
    try {
      const res = await fetch('/api/line/login/password/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device, email, password }),
      });
      const data = (await res.json()) as { loginId?: string; error?: string };
      if (!res.ok || !data.loginId) {
        throw new Error(data.error || 'ログインに失敗しました。');
      }
      const id = data.loginId;
      setPassword('');

      pwPollRef.current = window.setInterval(async () => {
        try {
          const stRes = await fetch(
            `/api/line/login/password/status?loginId=${encodeURIComponent(id)}`,
          );
          const st = (await stRes.json()) as {
            status?: string;
            pincode?: string;
            sessionId?: string;
            profile?: LineProfile;
            error?: string;
          };
          if (!stRes.ok) {
            stopPolling();
            setPwLoading(false);
            setPwError(st.error || 'ログインセッションが終了しました。');
            return;
          }
          if (st.status === 'pincode' && st.pincode) {
            setPwPin(st.pincode);
          } else if (st.status === 'success' && st.sessionId && st.profile) {
            stopPolling();
            setPwLoading(false);
            saveSession(st.sessionId, st.profile);
          } else if (st.status === 'error') {
            stopPolling();
            setPwLoading(false);
            setPwError(st.error || 'ログインに失敗しました。');
          }
        } catch {
          // continue polling
        }
      }, 1500);
    } catch (err) {
      setPwLoading(false);
      setPwError(err instanceof Error ? err.message : 'ログインに失敗しました。');
    }
  };

  const handleTokenLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setTokenError('');
    setTokenLoading(true);
    try {
      const res = await fetch('/api/line/login/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device, input: tokenInput }),
      });
      const data = (await res.json()) as {
        sessionId?: string;
        profile?: LineProfile;
        error?: string;
      };
      if (!res.ok || !data.sessionId || !data.profile) {
        throw new Error(data.error || 'セッション復元に失敗しました。');
      }
      setTokenInput('');
      saveSession(data.sessionId, data.profile);
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'セッション復元に失敗しました。');
    } finally {
      setTokenLoading(false);
    }
  };

  const loadDirectory = useCallback(async () => {
    if (!sessionId || !profile) return;
    setLoadingList(true);
    try {
      const [frRes, chRes] = await Promise.all([
        fetch('/api/line/friends', { headers: { 'x-line-session': sessionId } }),
        fetch('/api/line/chats', { headers: { 'x-line-session': sessionId } }),
      ]);
      if (frRes.status === 401 || chRes.status === 401) {
        clearSession();
        return;
      }
      if (frRes.ok) {
        const frData = (await frRes.json()) as { friends?: LineFriend[] };
        setFriends(Array.isArray(frData.friends) ? frData.friends : []);
      }
      if (chRes.ok) {
        const chData = (await chRes.json()) as { chats?: LineChat[]; totalUnread?: number };
        setChats(Array.isArray(chData.chats) ? chData.chats : []);
        setServerTotalUnread(
          typeof chData.totalUnread === 'number' && Number.isFinite(chData.totalUnread)
            ? chData.totalUnread
            : null,
        );
      }
    } catch {
      // keep existing items
    } finally {
      setLoadingList(false);
    }
  }, [clearSession, profile, sessionId]);

  useEffect(() => {
    if (profile && sessionId) {
      void loadDirectory();
    }
  }, [loadDirectory, profile, sessionId]);

  const loadMessages = useCallback(
    async (to: string, showSpinner = false) => {
      if (!sessionId || !to) return;
      if (showSpinner) setLoadingMessages(true);
      setChatError('');
      try {
        const res = await fetch(
          `/api/line/messages?to=${encodeURIComponent(to)}&limit=40`,
          { headers: { 'x-line-session': sessionId } },
        );
        if (res.status === 401) {
          clearSession();
          return;
        }
        const data = (await res.json()) as { messages?: LineMessage[]; error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'メッセージを取得できませんでした。');
        }
        setMessages(Array.isArray(data.messages) ? data.messages : []);
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'メッセージの取得に失敗しました。');
      } finally {
        if (showSpinner) setLoadingMessages(false);
      }
    },
    [clearSession, sessionId],
  );

  // Poll active conversation every 4s
  useEffect(() => {
    if (!activeChat || !sessionId || !profile) return;
    void loadMessages(activeChat.mid, true);
    const id = window.setInterval(() => {
      void loadMessages(activeChat.mid, false);
    }, 4000);
    return () => window.clearInterval(id);
  }, [activeChat, loadMessages, profile, sessionId]);

  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChat?.mid]);

  const clearPendingAttachment = useCallback(() => {
    setPendingAttachment((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  useEffect(() => {
    clearPendingAttachment();
  }, [activeChat?.mid, clearPendingAttachment]);

  const handleSelectFile = (e: React.ChangeEvent<HTMLInputElement>, forceMode: 'media' | 'file') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setChatError('');
    if (file.size > MAX_UPLOAD_BYTES) {
      setChatError('ファイルサイズは15MB以下にしてください。');
      e.target.value = '';
      return;
    }
    let kind: 'image' | 'video' | 'file' = 'file';
    if (forceMode === 'media') {
      if (file.type.startsWith('image/')) kind = 'image';
      else if (file.type.startsWith('video/')) kind = 'video';
    } else if (file.type.startsWith('image/')) {
      kind = 'image';
    }
    const previewUrl = kind === 'image' ? URL.createObjectURL(file) : undefined;
    setPendingAttachment((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return { file, kind, previewUrl };
    });
  };

  const handleSendAttachment = useCallback(async () => {
    if (!pendingAttachment || !activeChat || !sessionId || uploading) return;
    setUploading(true);
    setChatError('');
    try {
      const dataBase64 = await fileToBase64(pendingAttachment.file);
      const res = await fetch('/api/line/messages/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-line-session': sessionId,
        },
        body: JSON.stringify({
          to: activeChat.mid,
          kind: pendingAttachment.kind,
          fileName: pendingAttachment.file.name,
          mimeType: pendingAttachment.file.type || 'application/octet-stream',
          dataBase64,
        }),
      });
      const data = (await res.json()) as { message?: LineMessage; error?: string };
      if (!res.ok || !data.message) {
        throw new Error(data.error || 'ファイルの送信に失敗しました。');
      }
      setMessages((prev) => [...prev, data.message!]);
      const previewLabel =
        pendingAttachment.kind === 'image'
          ? '[画像]'
          : pendingAttachment.kind === 'video'
            ? '[動画]'
            : `[ファイル] ${pendingAttachment.file.name}`;
      setChats((prev) => {
        const idx = prev.findIndex((c) => c.mid === activeChat.mid);
        if (idx === -1) return prev;
        const updated = {
          ...prev[idx],
          lastMessage: previewLabel,
          lastTime: data.message!.createdTime,
        };
        return [updated, ...prev.filter((_, i) => i !== idx)];
      });
      clearPendingAttachment();
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'ファイルの送信に失敗しました。');
    } finally {
      setUploading(false);
    }
  }, [activeChat, clearPendingAttachment, pendingAttachment, sessionId, uploading]);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(''), 2400);
  }, []);

  useEffect(() => {
    setReplyingTo(null);
    setActionMenuMsg(null);
  }, [activeChat?.mid]);

  const handleReactMessage = useCallback(
    async (msg: LineMessage, reaction: ReactionKey) => {
      if (!activeChat || !sessionId || !msg.id) return;
      const isUndo = msg.myReaction === reaction;
      const nextReaction = isUndo ? 'UNDO' : reaction;
      setActionMenuMsg(null);

      // Optimistic UI update
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== msg.id) return m;
          const prevList = [...(m.reactions || [])];
          if (m.myReaction) {
            const oldIdx = prevList.findIndex((r) => r.type === m.myReaction);
            if (oldIdx >= 0) {
              if (prevList[oldIdx].count <= 1) prevList.splice(oldIdx, 1);
              else prevList[oldIdx] = { ...prevList[oldIdx], count: prevList[oldIdx].count - 1 };
            }
          }
          if (!isUndo) {
            const newIdx = prevList.findIndex((r) => r.type === reaction);
            if (newIdx >= 0) prevList[newIdx] = { ...prevList[newIdx], count: prevList[newIdx].count + 1 };
            else prevList.push({ type: reaction, count: 1 });
          }
          return {
            ...m,
            reactions: prevList.length > 0 ? prevList : undefined,
            myReaction: isUndo ? undefined : reaction,
          };
        }),
      );

      try {
        const res = await fetch('/api/line/messages/react', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-line-session': sessionId,
          },
          body: JSON.stringify({ to: activeChat.mid, messageId: msg.id, reaction: nextReaction }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || 'リアクション送信に失敗しました。');
        }
        showToast(isUndo ? 'リアクションを取り消しました' : 'リアクションを送信しました');
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'リアクション送信に失敗しました。');
        void loadMessages(activeChat.mid, false);
      }
    },
    [activeChat, loadMessages, sessionId, showToast],
  );

  const handleCopyMessageText = useCallback(
    async (msg: LineMessage) => {
      setActionMenuMsg(null);
      try {
        await navigator.clipboard.writeText(msg.text || '');
        showToast('コピーしました');
      } catch {
        setPartialCopyText(msg.text || '');
      }
    },
    [showToast],
  );

  const handleKeepMemo = useCallback(
    async (msg: LineMessage) => {
      setActionMenuMsg(null);
      if (!sessionId) return;
      try {
        const res = await fetch('/api/line/messages/keep', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-line-session': sessionId,
          },
          body: JSON.stringify({
            text: msg.kind === 'sticker' ? '' : msg.text,
            stickerId: msg.stickerId,
            packageId: msg.stickerPackageId,
            version: msg.stickerVersion,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Keepメモ保存に失敗しました。');
        showToast('Keepメモに保存しました');
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Keepメモ保存に失敗しました。');
      }
    },
    [sessionId, showToast],
  );

  const handleSaveAsNote = useCallback(
    async (msg: LineMessage) => {
      setActionMenuMsg(null);
      if (!sessionId) return;
      const noteText = `[ノートメモ]\n${msg.senderName ? `${msg.senderName}: ` : ''}${msg.text}`;
      try {
        const res = await fetch('/api/line/messages/keep', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-line-session': sessionId,
          },
          body: JSON.stringify({ text: noteText }),
        });
        if (!res.ok) throw new Error('メモ保存に失敗しました。');
        showToast('Keepメモ（ノート）に保存しました');
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'メモ保存に失敗しました。');
      }
    },
    [sessionId, showToast],
  );

  const handleUnsendOrDelete = useCallback(
    async (msg: LineMessage) => {
      setActionMenuMsg(null);
      if (!activeChat || !sessionId || !msg.id) return;
      try {
        const endpoint = msg.isMyMessage ? '/api/line/messages/unsend' : '/api/line/messages/delete';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-line-session': sessionId,
          },
          body: JSON.stringify({ to: activeChat.mid, messageId: msg.id }),
        });
        const data = (await res.json().catch(() => ({}))) as { localOnly?: boolean; error?: string };
        if (!res.ok) throw new Error(data.error || '削除できませんでした。');
        if (msg.isMyMessage) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === msg.id
                ? { ...m, kind: 'system', text: 'メッセージの送信を取り消しました' }
                : m,
            ),
          );
          showToast('送信を取り消しました');
        } else {
          setHiddenMsgIds((prev) => new Set([...prev, msg.id]));
          showToast(data.localOnly ? '画面から削除しました' : 'メッセージを削除しました');
        }
      } catch (err) {
        setChatError(err instanceof Error ? err.message : '削除できませんでした。');
      }
    },
    [activeChat, sessionId, showToast],
  );

  const handleReportMessage = useCallback(
    async (msg: LineMessage) => {
      setActionMenuMsg(null);
      if (!activeChat || !sessionId || !msg.id) return;
      try {
        const res = await fetch('/api/line/messages/report', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-line-session': sessionId,
          },
          body: JSON.stringify({ to: activeChat.mid, messageId: msg.id }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || '通報できませんでした。');
        showToast('通報を送信しました');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '通報できませんでした。');
      }
    },
    [activeChat, sessionId, showToast],
  );

  const handleStartReply = useCallback((msg: LineMessage) => {
    setActionMenuMsg(null);
    setReplyingTo(msg);
    window.setTimeout(() => composerInputRef.current?.focus(), 60);
  }, []);

  const handleForwardSend = useCallback(
    async (targetMid: string, targetName: string) => {
      if (!forwardMsg || !sessionId || forwardingTo) return;
      setForwardingTo(targetMid);
      try {
        if (forwardMsg.kind === 'sticker' && forwardMsg.stickerId && forwardMsg.stickerPackageId) {
          const res = await fetch('/api/line/messages/sticker', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-line-session': sessionId,
            },
            body: JSON.stringify({
              to: targetMid,
              packageId: forwardMsg.stickerPackageId,
              stickerId: forwardMsg.stickerId,
              version: forwardMsg.stickerVersion || '1',
            }),
          });
          if (!res.ok) throw new Error('転送に失敗しました。');
        } else {
          const res = await fetch('/api/line/messages/send', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-line-session': sessionId,
            },
            body: JSON.stringify({ to: targetMid, text: forwardMsg.text || '' }),
          });
          if (!res.ok) throw new Error('転送に失敗しました。');
        }
        setForwardMsg(null);
        setForwardQuery('');
        showToast(`${targetName} に転送しました`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '転送に失敗しました。');
      } finally {
        setForwardingTo('');
      }
    },
    [forwardMsg, forwardingTo, sessionId, showToast],
  );

  const startLongPress = (msg: LineMessage) => {
    if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      setActionMenuMsg(msg);
      longPressTimerRef.current = null;
    }, 450);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pendingAttachment && !uploading) {
      await handleSendAttachment();
      if (!composerText.trim()) return;
    }
    const text = composerText.trim();
    if (!text || !activeChat || !sessionId || sending) return;
    const replyTarget = replyingTo;
    setSending(true);
    setChatError('');
    try {
      const res = await fetch('/api/line/messages/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-line-session': sessionId,
        },
        body: JSON.stringify({
          to: activeChat.mid,
          text,
          ...(replyTarget?.id ? { relatedMessageId: replyTarget.id } : {}),
        }),
      });
      const data = (await res.json()) as { message?: LineMessage; error?: string };
      if (!res.ok || !data.message) {
        throw new Error(data.error || '送信に失敗しました。');
      }
      const nextMsg: LineMessage = replyTarget
        ? {
            ...data.message,
            relatedMessageId: replyTarget.id,
            replyPreview: {
              id: replyTarget.id,
              senderName: replyTarget.senderName || (activeChat.type === 'direct' ? activeChat.name : undefined),
              text: replyTarget.text || `[${replyTarget.kind}]`,
            },
          }
        : data.message;
      setComposerText('');
      setReplyingTo(null);
      setMessages((prev) => [...prev, nextMsg]);
      setChats((prev) => {
        const idx = prev.findIndex((c) => c.mid === activeChat.mid);
        if (idx === -1) return prev;
        const updated = {
          ...prev[idx],
          lastMessage: text,
          lastTime: nextMsg.createdTime,
        };
        return [updated, ...prev.filter((_, i) => i !== idx)];
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : '送信に失敗しました。');
    } finally {
      setSending(false);
    }
  };

  const loadStickers = useCallback(async () => {
    if (!sessionId || !profile) return;
    setLoadingStickers(true);
    setStickerError('');
    try {
      const res = await fetch('/api/line/stickers', {
        headers: { 'x-line-session': sessionId },
      });
      if (res.status === 401) {
        clearSession();
        return;
      }
      const data = (await res.json()) as {
        packages?: StickerPackage[];
        source?: 'owned' | 'mixed' | 'default';
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'スタンプ一覧を読み込めませんでした。');
      }
      const list = Array.isArray(data.packages) ? data.packages : [];
      setStickerPackages(list);
      setStickerSource(data.source || 'default');
      setActiveStickerPkgId((prev) =>
        prev && list.some((p) => p.packageId === prev) ? prev : list[0]?.packageId || '',
      );
    } catch (err) {
      setStickerError(err instanceof Error ? err.message : 'スタンプの読み込みに失敗しました。');
    } finally {
      setLoadingStickers(false);
    }
  }, [clearSession, profile, sessionId]);

  useEffect(() => {
    if (stickerOpen && stickerPackages.length === 0 && !loadingStickers && sessionId && profile) {
      void loadStickers();
    }
  }, [stickerOpen, stickerPackages.length, loadingStickers, sessionId, profile, loadStickers]);

  const handleAddStickerPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = addStickerPkgInput.trim();
    if (!raw || !sessionId || addingStickerPkg) return;
    setAddingStickerPkg(true);
    setStickerError('');
    try {
      const res = await fetch(`/api/line/stickers/package?id=${encodeURIComponent(raw)}`, {
        headers: { 'x-line-session': sessionId },
      });
      const data = (await res.json()) as { package?: StickerPackage; error?: string };
      if (!res.ok || !data.package) {
        throw new Error(data.error || 'スタンプパックを追加できませんでした。');
      }
      const pkg = data.package;
      setStickerPackages((prev) => {
        if (prev.some((p) => p.packageId === pkg.packageId)) return prev;
        return [pkg, ...prev];
      });
      setActiveStickerPkgId(pkg.packageId);
      setAddStickerPkgInput('');
      setShowAddStickerPkg(false);
    } catch (err) {
      setStickerError(err instanceof Error ? err.message : 'スタンプパックの追加に失敗しました。');
    } finally {
      setAddingStickerPkg(false);
    }
  };

  const handleSendSticker = async (pkg: StickerPackage, item: StickerItem) => {
    if (!activeChat || !sessionId || sendingStickerId) return;
    setSendingStickerId(item.id);
    setChatError('');
    setStickerError('');
    try {
      const res = await fetch('/api/line/messages/sticker', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-line-session': sessionId,
        },
        body: JSON.stringify({
          to: activeChat.mid,
          packageId: pkg.packageId,
          stickerId: item.id,
          version: pkg.version,
        }),
      });
      const data = (await res.json()) as { message?: LineMessage; error?: string };
      if (!res.ok || !data.message) {
        throw new Error(data.error || 'スタンプの送信に失敗しました。');
      }
      setMessages((prev) => [...prev, data.message!]);
      setChats((prev) => {
        const idx = prev.findIndex((c) => c.mid === activeChat.mid);
        if (idx === -1) return prev;
        const updated = {
          ...prev[idx],
          lastMessage: '[スタンプ]',
          lastTime: data.message!.createdTime,
        };
        return [updated, ...prev.filter((_, i) => i !== idx)];
      });
    } catch (err) {
      setStickerError(err instanceof Error ? err.message : 'スタンプの送信に失敗しました。');
    } finally {
      setSendingStickerId('');
    }
  };

  const handleOpenSettings = async () => {
    setSettingsOpen(true);
    setCopiedExport(false);
    setCopiedToken(false);
    if (!sessionId) return;
    try {
      const res = await fetch('/api/line/session', {
        headers: { 'x-line-session': sessionId },
      });
      if (res.ok) {
        const data = (await res.json()) as { sessionExport?: { accessToken?: string } };
        if (data.sessionExport) {
          setSessionExportJson(JSON.stringify(data.sessionExport, null, 2));
          if (typeof data.sessionExport.accessToken === 'string') {
            setSessionAccessToken(data.sessionExport.accessToken);
          }
        }
      }
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    if (sessionId) {
      try {
        await fetch('/api/line/logout', {
          method: 'POST',
          headers: { 'x-line-session': sessionId },
        });
      } catch {
        // ignore
      }
    }
    clearSession();
    setQrStatus('idle');
    setQrLoginId('');
  };

  const handleCopyExport = async () => {
    if (!sessionExportJson) return;
    try {
      await navigator.clipboard.writeText(sessionExportJson);
      setCopiedExport(true);
      window.setTimeout(() => setCopiedExport(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleCopyToken = async () => {
    if (!sessionAccessToken) return;
    try {
      await navigator.clipboard.writeText(sessionAccessToken);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleCopyQrLink = async () => {
    if (!qrUrl) return;
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopiedQrLink(true);
      window.setTimeout(() => setCopiedQrLink(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const unreadByType = useMemo(() => {
    let direct = 0;
    let group = 0;
    let square = 0;
    for (const c of chats) {
      const n = c.unreadCount || 0;
      if (c.type === 'direct') direct += n;
      else if (c.type === 'group') group += n;
      else if (c.type === 'square') square += n;
    }
    return {
      all: direct + group + square,
      direct,
      group,
      square,
    };
  }, [chats]);

  const totalUnread = useMemo(
    () =>
      serverTotalUnread !== null
        ? Math.max(serverTotalUnread, unreadByType.all)
        : unreadByType.all,
    [serverTotalUnread, unreadByType.all],
  );

  const activeStickerPackage = useMemo(
    () =>
      stickerPackages.find((p) => p.packageId === activeStickerPkgId) ||
      stickerPackages[0] ||
      null,
    [activeStickerPkgId, stickerPackages],
  );

  const filteredFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(
      (f) => f.displayName.toLowerCase().includes(q) || f.statusMessage.toLowerCase().includes(q),
    );
  }, [friends, searchQuery]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const byType =
      chatFilter === 'all' ? chats : chats.filter((c) => c.type === chatFilter);
    if (!q) return byType;
    return byType.filter(
      (c) => c.name.toLowerCase().includes(q) || c.lastMessage.toLowerCase().includes(q),
    );
  }, [chatFilter, chats, searchQuery]);

  // Also surface friends not yet present in the talk list when searching or browsing chats
  const missingFriendsForTalkTab = useMemo(() => {
    const chatMids = new Set(chats.map((c) => c.mid));
    const q = searchQuery.trim().toLowerCase();
    if (!q && chatFilter !== 'direct') return [];
    return friends.filter((f) => {
      if (chatMids.has(f.mid)) return false;
      if (!q) return true;
      return f.displayName.toLowerCase().includes(q) || f.statusMessage.toLowerCase().includes(q);
    });
  }, [chatFilter, chats, friends, searchQuery]);

  // GAS fallback view
  if (isGas) {
    return (
      <div className="flex h-full w-full flex-col bg-[#F4F6F8] text-[#111827]">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-white px-4">
          <div className="flex items-center gap-2.5">
            <LineLogoMark size={30} />
            <span className="text-base font-bold tracking-tight text-[#111827]">LINE</span>
          </div>
          <ServiceSwitcher activeApp={activeApp} onSwitchApp={onSwitchApp} />
        </header>
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-sm">
            <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-[#06C755]" />
            <h1 className="text-lg font-bold text-[#111827]">サーバー版でご利用ください</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              LINE Web（@evex-dev/linejs）のQRログイン・トーク送受信は Node / Render サーバー環境でのみ動作します。
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Loading saved session
  if (restoringSession) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F4F6F8] text-[#111827]">
        <div className="flex flex-col items-center gap-3">
          <LineLogoMark size={48} />
          <Loader2 className="h-5 w-5 animate-spin text-[#06C755]" />
          <p className="text-xs font-medium text-[#6B7280]">接続を確認しています...</p>
        </div>
      </div>
    );
  }

  // Official-style LINE Login Screen
  if (!profile) {
    return (
      <div className="flex min-h-full w-full flex-col bg-[#F5F6F8] text-[#111827]">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-white px-4">
          <div className="flex items-center gap-2.5">
            <LineLogoMark size={30} />
            <span className="text-[17px] font-bold tracking-tight text-[#111827]">LINE</span>
          </div>
          <ServiceSwitcher activeApp={activeApp} onSwitchApp={onSwitchApp} />
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-8">
          <div className="w-full max-w-[420px] rounded-2xl border border-[#E5E7EB] bg-white px-7 py-8 shadow-[0_8px_30px_rgba(17,24,39,0.06)]">
            <div className="flex flex-col items-center text-center">
              <LineLogoMark size={52} />
              <h1 className="mt-4 text-xl font-bold tracking-tight text-[#111827]">LINE ログイン</h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280]">
                スマホのLINEアプリでQRコードを読み取るか、メールアドレスでログインしてください
              </p>
            </div>

            {/* Device slot selector */}
            <div className="mt-5">
              <label
                htmlFor="line-device-select"
                className="mb-1.5 block text-[11px] font-semibold text-[#4B5563]"
              >
                接続デバイス枠
              </label>
              <select
                id="line-device-select"
                value={device}
                onChange={(e) => {
                  setDevice(e.target.value as SupportedDevice);
                  if (loginTab === 'qr') {
                    setQrStatus('idle');
                    setQrLoginId('');
                  }
                }}
                className="h-10 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-[13px] font-medium text-[#111827] outline-none transition-colors focus:border-[#06C755] focus:ring-2 focus:ring-[#06C755]/15"
              >
                {DEVICE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 3 Login tabs */}
            <div
              role="tablist"
              aria-label="ログイン方法"
              className="mt-4 grid grid-cols-3 rounded-lg bg-[#F3F4F6] p-1 text-xs font-semibold"
            >
              {(
                [
                  { id: 'qr', label: 'QRコードログイン' },
                  { id: 'password', label: 'メールアドレス' },
                  { id: 'token', label: 'セッション復元' },
                ] as const
              ).map((tab) => {
                const active = loginTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLoginTab(tab.id)}
                    className={`rounded-md px-1.5 py-2 transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#06C755] text-white shadow-sm'
                        : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab 1: QR Login */}
            {loginTab === 'qr' && (
              <div className="mt-6 flex flex-col items-center">
                {qrStatus === 'pincode' && qrPin ? (
                  <div className="flex w-full flex-col items-center rounded-xl border border-[#06C755]/30 bg-[#ECFDF3] px-4 py-6 text-center">
                    <span className="text-xs font-semibold text-[#047857]">認証番号</span>
                    <div className="mt-2 font-mono text-4xl font-extrabold tracking-[0.2em] text-[#111827] tabular-nums">
                      {qrPin}
                    </div>
                    <p className="mt-3 text-xs text-[#065F46]">{qrStatusText}</p>
                  </div>
                ) : (
                  <div className="flex h-[228px] w-[228px] items-center justify-center rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-sm">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="LINEログインQRコード"
                        className="h-full w-full object-contain"
                      />
                    ) : qrStatus === 'error' ? (
                      <span className="px-4 text-center text-xs text-[#DC2626]">{qrStatusText}</span>
                    ) : (
                      <Loader2 className="h-7 w-7 animate-spin text-[#06C755]" />
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-col items-center gap-2 rounded-xl bg-[#F3F4F6] px-4 py-2 text-[11px] font-medium text-[#374151]">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        qrStatus === 'error' ? 'bg-[#EF4444]' : 'bg-[#06C755]'
                      }`}
                    />
                    <span>{qrStatusText}</span>
                  </div>
                  {qrRemainingSec > 0 && (qrStatus === 'ready' || qrStatus === 'pincode') && (
                    <span className="rounded-md bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#047857] shadow-xs tabular-nums">
                      残り {qrRemainingSec}秒
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void startQrLogin(true)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#06C755] px-4 text-sm font-bold text-white transition-colors hover:bg-[#05B34C] cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    QRコードを更新
                  </button>
                  {qrUrl && (
                    <button
                      type="button"
                      onClick={() => void handleCopyQrLink()}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 text-sm font-semibold text-[#374151] transition-colors hover:bg-[#F9FAFB] cursor-pointer"
                    >
                      {copiedQrLink ? (
                        <Check className="h-4 w-4 text-[#06C755]" />
                      ) : (
                        <Copy className="h-4 w-4 text-[#6B7280]" />
                      )}
                      {copiedQrLink ? 'コピー済み' : 'QRリンクをコピー'}
                    </button>
                  )}
                </div>

                {qrStatus === 'error' && qrErrorCode === 'EXCESSIVE_ACCESS' && (
                  <div className="mt-3 flex w-full flex-col gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-center">
                    <p className="text-[11px] leading-relaxed text-[#92400E]">
                      QRコード発行の回数制限にかかりました。別の方法でログインするか、1〜2分待ってからお試しください。
                    </p>
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setLoginTab('password')}
                        className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-semibold text-[#374151] shadow-xs ring-1 ring-[#D1D5DB] hover:bg-[#F9FAFB] cursor-pointer"
                      >
                        メールでログイン
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoginTab('token')}
                        className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-semibold text-[#374151] shadow-xs ring-1 ring-[#D1D5DB] hover:bg-[#F9FAFB] cursor-pointer"
                      >
                        セッション復元
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Email + Password */}
            {loginTab === 'password' && (
              <form onSubmit={handlePasswordLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="line-email" className="mb-1 block text-xs font-semibold text-[#374151]">
                    メールアドレス
                  </label>
                  <input
                    id="line-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@line.me"
                    autoComplete="username"
                    className="h-11 w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 text-sm text-[#111827] placeholder-[#9CA3AF] outline-none focus:border-[#06C755] focus:ring-2 focus:ring-[#06C755]/15"
                  />
                </div>
                <div>
                  <label htmlFor="line-pw" className="mb-1 block text-xs font-semibold text-[#374151]">
                    パスワード
                  </label>
                  <input
                    id="line-pw"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="h-11 w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 text-sm text-[#111827] placeholder-[#9CA3AF] outline-none focus:border-[#06C755] focus:ring-2 focus:ring-[#06C755]/15"
                  />
                </div>

                {pwPin && (
                  <div className="rounded-xl border border-[#06C755]/30 bg-[#ECFDF3] p-4 text-center">
                    <div className="text-xs font-semibold text-[#047857]">
                      スマホのLINEで下の番号を入力してください
                    </div>
                    <div className="mt-1 font-mono text-3xl font-extrabold tracking-[0.2em] text-[#111827] tabular-nums">
                      {pwPin}
                    </div>
                  </div>
                )}

                {pwError && (
                  <p role="alert" className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]">
                    {pwError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={pwLoading}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#06C755] text-sm font-bold text-white transition-colors hover:bg-[#05B34C] disabled:opacity-60 cursor-pointer"
                >
                  {pwLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  ログイン
                </button>
              </form>
            )}

            {/* Tab 3: Session / Token Restore */}
            {loginTab === 'token' && (
              <form onSubmit={handleTokenLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="line-token" className="mb-1 block text-xs font-semibold text-[#374151]">
                    アクセストークン または セッションJSON
                  </label>
                  <textarea
                    id="line-token"
                    rows={4}
                    required
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder='{"accessToken": "...", "storage": {...}} または eyJ...'
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2.5 font-mono text-xs text-[#111827] placeholder-[#9CA3AF] outline-none focus:border-[#06C755] focus:ring-2 focus:ring-[#06C755]/15"
                  />
                </div>

                {tokenError && (
                  <p role="alert" className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]">
                    {tokenError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={tokenLoading}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#06C755] text-sm font-bold text-white transition-colors hover:bg-[#05B34C] disabled:opacity-60 cursor-pointer"
                >
                  {tokenLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  セッションを復元して接続
                </button>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  // Official LINE Desktop & Mobile Authenticated Shell
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white text-[#111827]">
      {/* Top bar (matches official LINE desktop titlebar + service switcher) */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-white px-3">
        <div className="flex items-center gap-2">
          <LineLogoMark size={26} />
          <span className="text-[15px] font-bold tracking-tight text-[#111827]">LINE</span>
          {totalUnread > 0 && (
            <span className="rounded-full bg-[#EF4444] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </div>
        <ServiceSwitcher activeApp={activeApp} onSwitchApp={onSwitchApp} />
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Navigation Rail (official LINE dark slate rail) */}
        <nav
          aria-label="LINEメニュー"
          className="hidden w-14 shrink-0 flex-col items-center justify-between bg-[#262D38] py-3 text-[#9CA3AF] md:flex"
        >
          <div className="flex flex-col items-center gap-3">
            <div title={profile.displayName} className="mb-1">
              <Avatar src={profile.pictureUrl} name={profile.displayName} size={34} />
            </div>
            <button
              type="button"
              onClick={() => setMainTab('friends')}
              title="友だち"
              aria-label="友だち"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                mainTab === 'friends' ? 'bg-white/15 text-white' : 'hover:bg-white/10 hover:text-white'
              }`}
            >
              <UserIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setMainTab('chats')}
              title="トーク"
              aria-label="トーク"
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                mainTab === 'chats' ? 'bg-white/15 text-white' : 'hover:bg-white/10 hover:text-white'
              }`}
            >
              <MessageCircle className="h-5 w-5" />
              {totalUnread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] rounded-full bg-[#EF4444] px-1 text-center text-[10px] font-bold leading-4 text-white tabular-nums">
                  {totalUnread > 99 ? '99+' : totalUnread}
                </span>
              )}
            </button>
          </div>
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => void handleOpenSettings()}
              title="セッション設定"
              aria-label="セッション設定"
              className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Settings className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="ログアウト"
              aria-label="ログアウト"
              className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-white/10 hover:text-rose-300 cursor-pointer"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </nav>

        {/* Left Sidebar: Friends / Talks List */}
        <aside
          className={`flex min-h-0 w-full flex-col border-r border-[#E5E7EB] bg-white md:w-[300px] md:shrink-0 ${
            activeChat ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Search input */}
          <div className="flex flex-col gap-2 border-b border-[#F3F4F6] px-3 py-2.5">
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-lg bg-[#F3F4F6] px-2.5 py-1.5">
                <Search className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={mainTab === 'friends' ? '友だちを検索' : 'トーク・友だちを検索'}
                  className="w-full bg-transparent text-[13px] text-[#111827] placeholder-[#9CA3AF] outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadDirectory()}
                title="更新"
                aria-label="更新"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${loadingList ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {mainTab === 'chats' && (
              <div className="grid grid-cols-4 gap-0.5 rounded-lg bg-[#F3F4F6] p-0.5 text-[10.5px] font-semibold">
                {(
                  [
                    { id: 'all', label: 'すべて', unread: totalUnread },
                    { id: 'direct', label: '友だち', unread: unreadByType.direct },
                    { id: 'group', label: 'グループ', unread: unreadByType.group },
                    { id: 'square', label: 'オプチャ', unread: unreadByType.square },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setChatFilter(f.id)}
                    className={`flex items-center justify-center gap-0.5 rounded-md px-0.5 py-1 transition-colors whitespace-nowrap cursor-pointer ${
                      chatFilter === f.id
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    <span>{f.label}</span>
                    {f.unread > 0 && (
                      <span className="rounded-full bg-[#06C755] px-1 text-[9px] font-bold leading-[14px] text-white tabular-nums">
                        {f.unread > 99 ? '99+' : f.unread}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {mainTab === 'friends' ? (
              <div>
                {/* Own profile */}
                <div className="flex items-center gap-3 border-b border-[#F3F4F6] px-3.5 py-3">
                  <Avatar src={profile.pictureUrl} name={profile.displayName} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-[#111827]">
                      {profile.displayName}
                    </div>
                    {profile.statusMessage && (
                      <div className="truncate text-xs text-[#6B7280]">{profile.statusMessage}</div>
                    )}
                  </div>
                </div>
                <div className="px-3.5 pt-2.5 pb-1 text-[11px] font-semibold text-[#6B7280]">
                  友だち {filteredFriends.length}
                </div>
                {filteredFriends.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-[#9CA3AF]">
                    {loadingList ? '読み込み中...' : '友だちが見つかりません'}
                  </p>
                ) : (
                  filteredFriends.map((f) => (
                    <button
                      key={f.mid}
                      type="button"
                      onClick={() =>
                        setActiveChat({
                          mid: f.mid,
                          name: f.displayName,
                          type: 'direct',
                          pictureUrl: f.pictureUrl,
                        })
                      }
                      className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F5F6F8] cursor-pointer ${
                        activeChat?.mid === f.mid ? 'bg-[#ECFDF3]' : ''
                      }`}
                    >
                      <Avatar src={f.pictureUrl} name={f.displayName} size={42} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13.5px] font-semibold text-[#111827]">
                          {f.displayName}
                        </div>
                        {f.statusMessage && (
                          <div className="truncate text-xs text-[#6B7280]">{f.statusMessage}</div>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            ) : filteredChats.length === 0 && missingFriendsForTalkTab.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-[#9CA3AF]">
                {loadingList ? '読み込み中...' : 'トーク履歴がありません'}
              </p>
            ) : (
              <div>
                {filteredChats.map((c) => (
                  <button
                    key={c.mid}
                    type="button"
                    onClick={() =>
                      setActiveChat({
                        mid: c.mid,
                        name: c.name,
                        type: c.type,
                        memberCount: c.memberCount,
                        pictureUrl: c.pictureUrl,
                      })
                    }
                    className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[#F5F6F8] cursor-pointer ${
                      activeChat?.mid === c.mid ? 'bg-[#ECFDF3]' : ''
                    }`}
                  >
                    <Avatar
                      src={c.pictureUrl}
                      name={c.name}
                      size={44}
                      isGroup={c.type === 'group' || c.type === 'square'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1 truncate text-[13.5px] font-semibold text-[#111827]">
                          <span className="truncate">{c.name}</span>
                          {c.memberCount && c.memberCount > 0 && (
                            <span className="shrink-0 text-xs font-normal text-[#6B7280]">
                              ({c.memberCount})
                            </span>
                          )}
                          {c.type === 'square' && (
                            <span className="shrink-0 rounded bg-[#E0F2FE] px-1 py-0.5 text-[9px] font-bold leading-none text-[#0369A1]">
                              OC
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-[10px] text-[#9CA3AF] tabular-nums">
                          {formatChatListTime(c.lastTime)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-[#6B7280]">
                          {c.lastMessage || 'メッセージはありません'}
                        </span>
                        {c.unreadCount > 0 && (
                          <span className="shrink-0 rounded-full bg-[#06C755] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                            {c.unreadCount > 99 ? '99+' : c.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
                {missingFriendsForTalkTab.length > 0 && (
                  <>
                    <div className="border-t border-[#F3F4F6] px-3.5 pt-2.5 pb-1 text-[11px] font-semibold text-[#6B7280]">
                      トークを開始できる友だち ({missingFriendsForTalkTab.length})
                    </div>
                    {missingFriendsForTalkTab.map((f) => (
                      <button
                        key={f.mid}
                        type="button"
                        onClick={() =>
                          setActiveChat({
                            mid: f.mid,
                            name: f.displayName,
                            type: 'direct',
                            pictureUrl: f.pictureUrl,
                          })
                        }
                        className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F5F6F8] cursor-pointer ${
                          activeChat?.mid === f.mid ? 'bg-[#ECFDF3]' : ''
                        }`}
                      >
                        <Avatar src={f.pictureUrl} name={f.displayName} size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-semibold text-[#111827]">
                            {f.displayName}
                          </div>
                          {f.statusMessage && (
                            <div className="truncate text-[11px] text-[#6B7280]">{f.statusMessage}</div>
                          )}
                        </div>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Mobile Bottom Nav */}
          <nav
            aria-label="モバイルタブ"
            className="flex h-14 shrink-0 items-center justify-around border-t border-[#E5E7EB] bg-white md:hidden"
          >
            <button
              type="button"
              onClick={() => setMainTab('friends')}
              className={`flex flex-1 flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                mainTab === 'friends' ? 'text-[#111827]' : 'text-[#9CA3AF]'
              }`}
            >
              <UserIcon className="h-5 w-5" />
              友だち
            </button>
            <button
              type="button"
              onClick={() => setMainTab('chats')}
              className={`relative flex flex-1 flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                mainTab === 'chats' ? 'text-[#111827]' : 'text-[#9CA3AF]'
              }`}
            >
              <MessageCircle className="h-5 w-5" />
              トーク
              {totalUnread > 0 && (
                <span className="absolute top-0 left-[55%] rounded-full bg-[#EF4444] px-1 text-[9px] font-bold text-white">
                  {totalUnread > 99 ? '99+' : totalUnread}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleOpenSettings()}
              className="flex flex-1 flex-col items-center gap-0.5 text-[10px] font-semibold text-[#9CA3AF] cursor-pointer"
            >
              <Settings className="h-5 w-5" />
              設定
            </button>
          </nav>
        </aside>

        {/* Right Active Talk Room (Official LINE Talk Blue-Gray Background) */}
        <main
          className={`flex min-h-0 flex-1 flex-col bg-[#8FAAC7] ${
            activeChat ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeChat ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-[#F5F6F8] text-center text-[#6B7280]">
              <LineLogoMark size={52} />
              <p className="mt-4 text-sm font-semibold text-[#374151]">トークを選択してメッセージを開始</p>
            </div>
          ) : (
            <>
              {/* Talk Header */}
              <div className="flex h-14 shrink-0 items-center justify-between border-b border-black/10 bg-[#8FAAC7]/95 px-3 text-[#111827] backdrop-blur-sm">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveChat(null)}
                    aria-label="戻る"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-black/10 md:hidden cursor-pointer"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <Avatar
                    src={activeChat.pictureUrl}
                    name={activeChat.name}
                    size={36}
                    isGroup={activeChat.type === 'group' || activeChat.type === 'square'}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate text-[15px] font-bold leading-tight text-[#111827]">
                      <span className="truncate">{activeChat.name}</span>
                      {activeChat.memberCount && activeChat.memberCount > 0 && (
                        <span className="shrink-0 text-xs font-medium text-[#1F2937]/75">
                          ({activeChat.memberCount})
                        </span>
                      )}
                      {activeChat.type === 'square' && (
                        <span className="shrink-0 rounded bg-white/75 px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#0369A1]">
                          オプチャ
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void loadMessages(activeChat.mid, true)}
                  aria-label="メッセージを更新"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-black/10 cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingMessages ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {/* Message Timeline */}
              <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4 space-y-2.5">
                {chatError && (
                  <div className="mx-auto max-w-md rounded-lg bg-white/90 px-3 py-2 text-center text-xs text-[#DC2626] shadow-sm">
                    {chatError}
                  </div>
                )}
                {loadingMessages && messages.length === 0 ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="mx-auto mt-10 w-fit rounded-full bg-black/20 px-4 py-1.5 text-xs text-white">
                    まだメッセージはありません
                  </div>
                ) : (
                  messages
                    .filter((m) => !hiddenMsgIds.has(m.id))
                    .map((m) => {
                      if (m.kind === 'system') {
                        return (
                          <div key={m.id || `${m.createdTime}-${m.text}`} className="flex justify-center py-1">
                            <span className="rounded-full bg-black/20 px-3 py-1 text-[11px] font-medium text-white">
                              {m.text}
                            </span>
                          </div>
                        );
                      }

                      const senderDisplayName =
                        m.senderName || (activeChat.type === 'direct' ? activeChat.name : 'メンバー');
                      const senderPic =
                        m.senderPictureUrl || (activeChat.type === 'direct' ? activeChat.pictureUrl : '');

                      return (
                        <div
                          key={m.id || `${m.createdTime}-${m.text}`}
                          className={`group flex items-end gap-1.5 ${
                            m.isMyMessage ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {!m.isMyMessage && (
                            <Avatar src={senderPic} name={senderDisplayName} size={32} />
                          )}
                          {m.isMyMessage && (
                            <div className="flex shrink-0 items-end gap-1">
                              <button
                                type="button"
                                onClick={() => setActionMenuMsg(m)}
                                aria-label="メッセージメニュー"
                                className="mb-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[#1F2937]/60 opacity-0 transition-opacity hover:bg-black/10 group-hover:opacity-100 cursor-pointer"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                              <div className="flex shrink-0 flex-col items-end text-[10px] leading-tight text-[#1F2937]/80 tabular-nums">
                                {activeChat.type !== 'square' && m.readCount && m.readCount > 0 ? (
                                  <span className="font-semibold">
                                    {activeChat.type === 'group' ? `既読 ${m.readCount}` : '既読'}
                                  </span>
                                ) : null}
                                <span>{formatMessageTime(m.createdTime)}</span>
                              </div>
                            </div>
                          )}
                          <div
                            onContextMenu={(e) => {
                              e.preventDefault();
                              setActionMenuMsg(m);
                            }}
                            onTouchStart={() => startLongPress(m)}
                            onTouchEnd={cancelLongPress}
                            onTouchMove={cancelLongPress}
                            className={`flex max-w-[74%] flex-col select-none sm:select-text ${
                              m.isMyMessage ? 'items-end' : 'items-start'
                            }`}
                          >
                            {!m.isMyMessage && (activeChat.type === 'group' || activeChat.type === 'square') && (
                              <span className="mb-0.5 px-1 text-[11px] font-semibold text-[#1F2937]/85">
                                {senderDisplayName}
                              </span>
                            )}

                            {/* Reply Quote Preview */}
                            {m.replyPreview && (
                              <div
                                className={`mb-1 max-w-full rounded-xl border-l-2 border-[#06C755] px-2.5 py-1 text-[11px] ${
                                  m.isMyMessage ? 'bg-[#73C440]/85 text-[#111827]' : 'bg-white/75 text-[#374151]'
                                }`}
                              >
                                {m.replyPreview.senderName && (
                                  <div className="truncate font-semibold">{m.replyPreview.senderName}</div>
                                )}
                                <div className="truncate opacity-85">{m.replyPreview.text}</div>
                              </div>
                            )}

                            {m.kind === 'sticker' ? (
                              <StickerImage
                                url={m.stickerUrl}
                                fallbackUrl={m.stickerFallbackUrl}
                                isMyMessage={m.isMyMessage}
                              />
                            ) : m.kind === 'image' ? (
                              <MediaImage
                                mediaUrl={m.mediaUrl}
                                downloadUrl={m.downloadUrl}
                                fileName={m.fileName}
                                isMyMessage={m.isMyMessage}
                                onOpen={() =>
                                  setLightboxMedia({
                                    url: isSafeMediaUrl(m.downloadUrl) ? m.downloadUrl! : m.mediaUrl!,
                                    downloadUrl: isSafeMediaUrl(m.downloadUrl) ? m.downloadUrl : undefined,
                                    name: m.fileName || '画像',
                                  })
                                }
                              />
                            ) : m.kind === 'video' && isSafeMediaUrl(m.downloadUrl) ? (
                              <VideoBubble
                                mediaUrl={m.mediaUrl}
                                downloadUrl={m.downloadUrl!}
                                isMyMessage={m.isMyMessage}
                              />
                            ) : m.kind === 'audio' && isSafeMediaUrl(m.downloadUrl) ? (
                              <div
                                className={`rounded-2xl px-3 py-2 shadow-sm ${
                                  m.isMyMessage ? 'bg-[#8DE055]' : 'bg-white'
                                }`}
                              >
                                <audio src={m.downloadUrl} controls className="h-8 max-w-[220px]" />
                              </div>
                            ) : m.kind === 'file' ? (
                              <div
                                className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-[#111827] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
                                  m.isMyMessage
                                    ? 'rounded-tr-[4px] bg-[#8DE055]'
                                    : 'rounded-tl-[4px] bg-white'
                                }`}
                              >
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-black/10">
                                  <FileText className="h-5 w-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[13px] font-semibold">
                                    {m.fileName || m.text}
                                  </div>
                                  {m.fileSize ? (
                                    <div className="text-[11px] opacity-75">{formatFileSize(m.fileSize)}</div>
                                  ) : null}
                                </div>
                                {isSafeMediaUrl(m.downloadUrl) && (
                                  <a
                                    href={m.downloadUrl}
                                    download={m.fileName || 'file'}
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/10 hover:bg-black/20"
                                    aria-label="ダウンロード"
                                  >
                                    <Download className="h-4 w-4" />
                                  </a>
                                )}
                              </div>
                            ) : m.kind === 'call' ? (
                              <div
                                className={`inline-flex items-center gap-1.5 rounded-[18px] px-3.5 py-2 text-[13px] font-medium text-[#111827] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
                                  m.isMyMessage
                                    ? 'rounded-tr-[4px] bg-[#8DE055]'
                                    : 'rounded-tl-[4px] bg-white'
                                }`}
                              >
                                <Phone className="h-4 w-4" />
                                <span>{m.text}</span>
                              </div>
                            ) : m.kind === 'encrypted' ? (
                              <div
                                className={`inline-flex items-center gap-1.5 rounded-[18px] px-3.5 py-2 text-[12.5px] text-[#4B5563] italic shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
                                  m.isMyMessage
                                    ? 'rounded-tr-[4px] bg-[#8DE055]/85'
                                    : 'rounded-tl-[4px] bg-white/90'
                                }`}
                              >
                                <Lock className="h-3.5 w-3.5 shrink-0" />
                                <span>{m.text}</span>
                              </div>
                            ) : (
                              <div
                                className={`whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-[14px] leading-snug text-[#111827] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
                                  m.isMyMessage
                                    ? 'rounded-tr-[4px] bg-[#8DE055]'
                                    : 'rounded-tl-[4px] bg-white'
                                }`}
                              >
                                <MessageTextContent text={m.text} sticons={m.sticons} />
                              </div>
                            )}

                            {/* Reaction Pills */}
                            {m.reactions && m.reactions.length > 0 && (
                              <div
                                className={`mt-1 flex flex-wrap gap-1 ${
                                  m.isMyMessage ? 'justify-end' : 'justify-start'
                                }`}
                              >
                                {m.reactions.map((r) => {
                                  const mine = m.myReaction === r.type;
                                  return (
                                    <button
                                      key={r.type}
                                      type="button"
                                      onClick={() => void handleReactMessage(m, r.type)}
                                      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] font-semibold shadow-xs transition-colors cursor-pointer ${
                                        mine
                                          ? 'border-[#06C755] bg-[#ECFDF3] text-[#047857]'
                                          : 'border-white/70 bg-white/90 text-[#374151] hover:bg-white'
                                      }`}
                                    >
                                      <LineReactionFace type={r.type} size={15} />
                                      <span className="tabular-nums">{r.count}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          {!m.isMyMessage && (
                            <div className="flex shrink-0 items-end gap-1">
                              <div className="shrink-0 text-[10px] leading-tight text-[#1F2937]/80 tabular-nums">
                                {formatMessageTime(m.createdTime)}
                              </div>
                              <button
                                type="button"
                                onClick={() => setActionMenuMsg(m)}
                                aria-label="メッセージメニュー"
                                className="mb-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[#1F2937]/60 opacity-0 transition-opacity hover:bg-black/10 group-hover:opacity-100 cursor-pointer"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                )}
                <div ref={msgEndRef} />
              </div>

              {/* Reply Target Bar */}
              {replyingTo && (
                <div className="flex shrink-0 items-center gap-2 border-t border-[#E5E7EB] bg-[#F3F4F6] px-3 py-1.5">
                  <Reply className="h-4 w-4 shrink-0 text-[#06C755]" />
                  <div className="min-w-0 flex-1 border-l-2 border-[#06C755] pl-2">
                    <div className="truncate text-[11px] font-bold text-[#111827]">
                      {replyingTo.isMyMessage
                        ? '自分のメッセージにリプライ'
                        : `${replyingTo.senderName || activeChat.name} にリプライ`}
                    </div>
                    <div className="truncate text-[11px] text-[#6B7280]">
                      {replyingTo.text || `[${replyingTo.kind}]`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    aria-label="リプライをキャンセル"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#E5E7EB] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Pending Attachment Preview Bar */}
              {pendingAttachment && (
                <div className="flex shrink-0 items-center gap-2.5 border-t border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
                  {pendingAttachment.previewUrl ? (
                    <img
                      src={pendingAttachment.previewUrl}
                      alt={pendingAttachment.file.name}
                      className="h-11 w-11 rounded-lg object-cover border border-[#E5E7EB]"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#E5E7EB] text-[#374151]">
                      {pendingAttachment.kind === 'video' ? (
                        <Video className="h-5 w-5" />
                      ) : (
                        <FileText className="h-5 w-5" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-[#111827]">
                      {pendingAttachment.file.name}
                    </div>
                    <div className="text-[11px] text-[#6B7280]">
                      {formatFileSize(pendingAttachment.file.size)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearPendingAttachment}
                    aria-label="添付をキャンセル"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#E5E7EB] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Sticker Picker Panel */}
              {stickerOpen && (
                <div className="flex max-h-[300px] shrink-0 flex-col border-t border-[#E5E7EB] bg-white">
                  {/* Top Package Tabs */}
                  <div className="flex items-center gap-1 border-b border-[#F3F4F6] px-2 py-1">
                    <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
                      {stickerPackages.map((pkg) => {
                        const selected = activeStickerPackage?.packageId === pkg.packageId;
                        return (
                          <button
                            key={pkg.packageId}
                            type="button"
                            onClick={() => setActiveStickerPkgId(pkg.packageId)}
                            title={pkg.title}
                            className={`flex h-9 shrink-0 items-center justify-center rounded-lg px-2 transition-colors cursor-pointer ${
                              selected ? 'bg-[#ECFDF3] ring-1 ring-[#06C755]/40' : 'hover:bg-[#F3F4F6]'
                            }`}
                          >
                            <StickerTabIcon pkg={pkg} />
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddStickerPkg((v) => !v)}
                      title="パックID / URLで追加"
                      aria-label="パックIDで追加"
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        showAddStickerPkg
                          ? 'bg-[#ECFDF3] text-[#047857]'
                          : 'text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]'
                      }`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void loadStickers()}
                      title="スタンプを再取得"
                      aria-label="スタンプを再取得"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loadingStickers ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setStickerOpen(false)}
                      aria-label="スタンプ一覧を閉じる"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Optional Add Package ID / Store URL Input */}
                  {showAddStickerPkg && (
                    <form
                      onSubmit={handleAddStickerPackage}
                      className="flex items-center gap-1.5 border-b border-[#F3F4F6] bg-[#F9FAFB] px-2.5 py-1.5"
                    >
                      <input
                        type="text"
                        value={addStickerPkgInput}
                        onChange={(e) => setAddStickerPkgInput(e.target.value)}
                        placeholder="LINEストアURL または パックID（数字）"
                        className="h-8 flex-1 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs text-[#111827] placeholder-[#9CA3AF] outline-none focus:border-[#06C755]"
                      />
                      <button
                        type="submit"
                        disabled={addingStickerPkg || !addStickerPkgInput.trim()}
                        className="inline-flex h-8 items-center justify-center rounded-md bg-[#06C755] px-3 text-xs font-bold text-white hover:bg-[#05B34C] disabled:opacity-50 cursor-pointer"
                      >
                        {addingStickerPkg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : '追加'}
                      </button>
                    </form>
                  )}

                  {/* Source info line */}
                  <div className="flex items-center justify-between px-3 py-1 text-[10.5px] text-[#6B7280]">
                    <span className="truncate font-medium">
                      {activeStickerPackage?.title || 'スタンプ'}
                    </span>
                    <span className="shrink-0">
                      {stickerSource === 'owned'
                        ? '保有スタンプ'
                        : stickerSource === 'mixed'
                          ? '送信履歴 + 標準パック'
                          : '標準パック（+ で追加可）'}
                    </span>
                  </div>

                  {stickerError && (
                    <div className="mx-3 mb-1 rounded-md bg-[#FEF2F2] px-2.5 py-1 text-[11px] text-[#DC2626]">
                      {stickerError}
                    </div>
                  )}

                  {/* Stickers Grid */}
                  <div className="min-h-[150px] flex-1 overflow-y-auto px-2 pb-2">
                    {loadingStickers && stickerPackages.length === 0 ? (
                      <div className="flex h-[150px] items-center justify-center">
                        <Loader2 className="h-5 w-5 animate-spin text-[#06C755]" />
                      </div>
                    ) : !activeStickerPackage ? (
                      <div className="flex h-[150px] items-center justify-center text-xs text-[#9CA3AF]">
                        スタンプが見つかりませんでした
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
                        {activeStickerPackage.stickers.map((item) => (
                          <StickerTile
                            key={item.id}
                            item={item}
                            sending={sendingStickerId === item.id}
                            disabled={Boolean(sendingStickerId)}
                            onPick={() => void handleSendSticker(activeStickerPackage, item)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Message Composer with Sticker, Image & File Upload */}
              <form
                onSubmit={handleSendMessage}
                className="flex shrink-0 items-end gap-1.5 border-t border-[#E5E7EB] bg-white px-2.5 py-2.5"
              >
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => handleSelectFile(e, 'media')}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => handleSelectFile(e, 'file')}
                />
                <button
                  type="button"
                  onClick={() => setStickerOpen((v) => !v)}
                  title="スタンプを送信"
                  aria-label="スタンプを送信"
                  className={`flex h-[38px] w-[34px] shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
                    stickerOpen
                      ? 'bg-[#ECFDF3] text-[#06C755]'
                      : 'text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]'
                  }`}
                >
                  <Smile className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => imageInputRef.current?.click()}
                  title="画像・動画を送信"
                  aria-label="画像・動画を送信"
                  className="flex h-[38px] w-[34px] shrink-0 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] disabled:opacity-50 cursor-pointer"
                >
                  <ImageIcon className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  title="ファイルを送信"
                  aria-label="ファイルを送信"
                  className="flex h-[38px] w-[34px] shrink-0 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] disabled:opacity-50 cursor-pointer"
                >
                  <Paperclip className="h-5 w-5" />
                </button>
                <textarea
                  ref={composerInputRef}
                  rows={1}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder={
                    replyingTo
                      ? 'リプライを入力'
                      : pendingAttachment
                        ? '送信ボタンで添付を送信...'
                        : 'メッセージを入力'
                  }
                  className="max-h-28 min-h-[38px] flex-1 resize-none rounded-2xl bg-[#F3F4F6] px-4 py-2 text-[14px] text-[#111827] placeholder-[#9CA3AF] outline-none focus:ring-2 focus:ring-[#06C755]/25"
                />
                <button
                  type="submit"
                  disabled={sending || uploading || (!composerText.trim() && !pendingAttachment)}
                  aria-label="送信"
                  className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#06C755] text-white transition-colors hover:bg-[#05B34C] disabled:bg-[#D1D5DB] cursor-pointer"
                >
                  {sending || uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </form>
            </>
          )}
        </main>
      </div>

      {/* Session Export / Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-[#06C755]" />
                <h2 className="text-base font-bold text-[#111827]">セッション情報</h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="閉じる"
                className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#6B7280]">
              このJSONをコピーすると「セッション復元」から再ログインできます。パスワードと同等の機密情報のため第三者に共有しないでください。
            </p>
            {sessionAccessToken && (
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#374151]">アクセストークン</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyToken()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#06C755] hover:underline cursor-pointer"
                  >
                    {copiedToken ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedToken ? 'コピーしました' : 'トークンのみコピー'}
                  </button>
                </div>
                <input
                  readOnly
                  type="text"
                  value={sessionAccessToken}
                  className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] px-2.5 font-mono text-[11px] text-[#111827]"
                />
              </div>
            )}
            <textarea
              readOnly
              rows={5}
              value={sessionExportJson}
              className="mt-3 w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] p-2.5 font-mono text-[11px] text-[#111827]"
            />
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                ログアウト
              </button>
              <button
                type="button"
                onClick={() => void handleCopyExport()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#06C755] px-4 text-xs font-bold text-white hover:bg-[#05B34C] cursor-pointer"
              >
                {copiedExport ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedExport ? 'コピーしました' : 'セッションJSONをコピー'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Image Lightbox Modal */}
      {lightboxMedia && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxMedia(null)}
        >
          <div className="relative flex max-h-[90vh] max-w-[90vw] flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxMedia.url}
              alt={lightboxMedia.name}
              className="max-h-[80vh] max-w-full rounded-xl object-contain"
            />
            <div className="flex items-center gap-2">
              {lightboxMedia.downloadUrl && (
                <a
                  href={lightboxMedia.downloadUrl}
                  download={lightboxMedia.name}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#06C755] px-4 text-xs font-bold text-white hover:bg-[#05B34C]"
                >
                  <Download className="h-4 w-4" />
                  ダウンロード
                </a>
              )}
                <button
                  type="button"
                  onClick={() => setLightboxMedia(null)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/15 px-4 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  閉じる
                </button>
              </div>
            </div>
          </div>
      )}

      {/* Message Long-Press / Context Action Menu (LINE official style) */}
      {actionMenuMsg && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onClick={() => setActionMenuMsg(null)}
        >
          <div
            className="flex w-full max-w-[340px] flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Preview pill of selected message */}
            <div className="mx-auto max-w-full truncate rounded-2xl bg-white px-4 py-2 text-[13px] font-medium text-[#111827] shadow-lg">
              {actionMenuMsg.text || `[${actionMenuMsg.kind}]`}
            </div>

            {/* 4-column Dark Action Grid */}
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#222224]/95 text-white shadow-2xl">
              <div className="grid grid-cols-4 divide-x divide-y divide-white/10">
                <button
                  type="button"
                  onClick={() => void handleReportMessage(actionMenuMsg)}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <Flag className="h-5 w-5" />
                  <span>通報</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyMessageText(actionMenuMsg)}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <Copy className="h-5 w-5" />
                  <span>コピー</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPartialCopyText(actionMenuMsg.text || '');
                    setActionMenuMsg(null);
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <TextSelect className="h-5 w-5" />
                  <span>部分コピー</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleKeepMemo(actionMenuMsg)}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <Bookmark className="h-5 w-5" />
                  <span>Keepメモ</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleUnsendOrDelete(actionMenuMsg)}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] text-rose-300 hover:bg-white/10 cursor-pointer"
                >
                  <Trash2 className="h-5 w-5" />
                  <span>{actionMenuMsg.isMyMessage ? '送信取消' : '削除'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartReply(actionMenuMsg)}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <Reply className="h-5 w-5" />
                  <span>リプライ</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartReply(actionMenuMsg)}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <MessagesSquare className="h-5 w-5" />
                  <span>スレッド</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForwardMsg(actionMenuMsg);
                    setForwardQuery('');
                    setActionMenuMsg(null);
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <Forward className="h-5 w-5" />
                  <span>転送</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveAsNote(actionMenuMsg)}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <FileText className="h-5 w-5" />
                  <span>ノート</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScreenshotMsg(actionMenuMsg);
                    setActionMenuMsg(null);
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-3.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <Scan className="h-5 w-5" />
                  <span>スクショ</span>
                </button>
                <div className="bg-transparent" />
                <div className="bg-transparent" />
              </div>
            </div>

            {/* Bottom 6-Emoji Reaction Bar */}
            <div className="flex items-center justify-between rounded-full bg-white/95 px-2.5 py-2 shadow-2xl">
              {REACTION_LIST.map((r) => {
                const selected = actionMenuMsg.myReaction === r.key;
                return (
                  <button
                    key={r.key}
                    type="button"
                    title={r.label}
                    aria-label={r.label}
                    onClick={() => void handleReactMessage(actionMenuMsg, r.key)}
                    className={`rounded-full p-1 transition-transform hover:scale-125 cursor-pointer ${
                      selected ? 'ring-2 ring-[#06C755] bg-[#ECFDF3]' : ''
                    }`}
                  >
                    <LineReactionFace type={r.key} size={36} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Partial Copy Modal */}
      {partialCopyText !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setPartialCopyText(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111827]">部分コピー</h3>
              <button
                type="button"
                onClick={() => setPartialCopyText(null)}
                aria-label="閉じる"
                className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-2 text-[11px] text-[#6B7280]">必要な部分を選択してコピーしてください</p>
            <textarea
              readOnly
              rows={5}
              value={partialCopyText}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] p-2.5 text-[13.5px] leading-relaxed text-[#111827] select-text outline-none focus:border-[#06C755]"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(partialCopyText);
                    showToast('全文をコピーしました');
                    setPartialCopyText(null);
                  } catch {
                    // ignore
                  }
                }}
                className="rounded-lg bg-[#06C755] px-4 py-2 text-xs font-bold text-white hover:bg-[#05B34C] cursor-pointer"
              >
                全文コピー
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Forward Message Picker Modal */}
      {forwardMsg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setForwardMsg(null)}
        >
          <div
            className="flex max-h-[80vh] w-full max-w-sm flex-col rounded-2xl bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111827]">転送先を選択</h3>
              <button
                type="button"
                onClick={() => setForwardMsg(null)}
                aria-label="閉じる"
                className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={forwardQuery}
              onChange={(e) => setForwardQuery(e.target.value)}
              placeholder="トーク・友だちを検索"
              className="mb-2 h-9 w-full rounded-lg bg-[#F3F4F6] px-3 text-xs text-[#111827] placeholder-[#9CA3AF] outline-none"
            />
            <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[#F3F4F6]">
              {chats
                .filter((c) => c.name.toLowerCase().includes(forwardQuery.trim().toLowerCase()))
                .map((c) => (
                  <button
                    key={c.mid}
                    type="button"
                    disabled={Boolean(forwardingTo)}
                    onClick={() => void handleForwardSend(c.mid, c.name)}
                    className="flex w-full items-center gap-2.5 px-1 py-2 text-left hover:bg-[#F5F6F8] disabled:opacity-50 cursor-pointer"
                  >
                    <Avatar src={c.pictureUrl} name={c.name} size={34} isGroup={c.type !== 'direct'} />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[#111827]">
                      {c.name}
                    </span>
                    {forwardingTo === c.mid && (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#06C755]" />
                    )}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Screenshot / Quote Card Modal */}
      {screenshotMsg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setScreenshotMsg(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#8FAAC7] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-2.5">
              <Avatar
                src={screenshotMsg.senderPictureUrl}
                name={screenshotMsg.senderName || activeChat?.name || 'LINE'}
                size={36}
              />
              <div className="min-w-0 flex-1">
                <div className="mb-1 text-xs font-bold text-[#111827]">
                  {screenshotMsg.isMyMessage
                    ? profile.displayName
                    : screenshotMsg.senderName || activeChat?.name || 'メンバー'}
                </div>
                <div className="whitespace-pre-wrap break-words rounded-2xl bg-white px-3.5 py-2.5 text-[14px] leading-snug text-[#111827] shadow-sm">
                  {screenshotMsg.text}
                </div>
                <div className="mt-1 text-right text-[10px] text-[#1F2937]/80">
                  {formatMessageTime(screenshotMsg.createdTime)}
                </div>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setScreenshotMsg(null)}
                className="rounded-lg bg-white/90 px-4 py-1.5 text-xs font-bold text-[#111827] hover:bg-white cursor-pointer"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toastText && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-[#111827]/90 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toastText}
        </div>
      )}
    </div>
  );
}
