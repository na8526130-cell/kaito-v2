import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Bell,
  BellOff,
  Bookmark,
  Calendar,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  EyeOff,
  FileText,
  Flag,
  FolderOpen,
  Forward,
  Image as ImageIcon,
  KeyRound,
  Link2,
  List,
  Loader2,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  MessagesSquare,
  Mic,
  MoreHorizontal,
  Paperclip,
  Phone,
  Pin,
  Plus,
  QrCode,
  RefreshCw,
  Reply,
  Scan,
  Search,
  Send,
  Settings,
  Share2,
  ShieldAlert,
  Smile,
  Square,
  Star,
  TextSelect,
  Trash2,
  User as UserIcon,
  UserPlus,
  Users,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import type { ActiveService } from '../App';
import { isGasRuntime } from '../utils/runtime';
import {
  AddFriendModal,
  CHAT_WALLPAPER_PRESETS,
  DEFAULT_LINE_PREFS,
  EmojiPickerPopover,
  GroupOrSquareModal,
  LineSettingsModal,
  RoomExtrasPanel,
  TalkToolsModal,
  ThreadPanel,
  playChime,
  showDesktopNotification,
  type ExtraMessage,
  type LinePrefs,
} from './LineExtras';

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
  const [chatFilter, setChatFilter] = useState<'all' | 'unread' | 'favorite' | 'direct' | 'group' | 'square'>('all');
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

  // Room info drawer (IMG_0155 OpenChat / IMG_0156 Talk & Group)
  const [roomInfoOpen, setRoomInfoOpen] = useState<boolean>(false);
  const [roomInfoSubView, setRoomInfoSubView] = useState<'menu' | 'members' | 'media' | 'links' | 'files' | 'notes'>('menu');
  const [roomInfo, setRoomInfo] = useState<{
    mid: string;
    type: 'direct' | 'group' | 'square';
    memberCount: number;
    members: Array<{
      mid: string;
      displayName: string;
      pictureUrl: string;
      statusMessage?: string;
      isSelf?: boolean;
      role?: string;
    }>;
    inviteUrl: string;
  } | null>(null);
  const [loadingRoomInfo, setLoadingRoomInfo] = useState<boolean>(false);
  const [mutedRooms, setMutedRooms] = useState<Set<string>>(() => new Set());
  const [confirmRoomAction, setConfirmRoomAction] = useState<'leave' | 'block' | null>(null);
  const [roomActionBusy, setRoomActionBusy] = useState<boolean>(false);

  // Profile card (self IMG_0157 & other user), edit screen (IMG_0158), QR modal (IMG_0159)
  const [profileModal, setProfileModal] = useState<{
    mid: string;
    isSelf: boolean;
    fallbackName?: string;
    fallbackPictureUrl?: string;
    isSquareMember?: boolean;
  } | null>(null);
  const [profileDetail, setProfileDetail] = useState<{
    mid: string;
    displayName: string;
    statusMessage: string;
    pictureUrl: string;
    coverUrl?: string;
    userid?: string;
    phone?: string;
    birthday?: string;
    isSelf: boolean;
    isSquareMember?: boolean;
  } | null>(null);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(false);
  const [confirmProfileBlock, setConfirmProfileBlock] = useState<boolean>(false);

  const [profileEditOpen, setProfileEditOpen] = useState<boolean>(false);
  const [editDisplayName, setEditDisplayName] = useState<string>('');
  const [editStatusMessage, setEditStatusMessage] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState<boolean>(false);

  const [qrModalOpen, setQrModalOpen] = useState<boolean>(false);
  const [qrTicketData, setQrTicketData] = useState<{ ticketUrl: string; qrDataUrl: string } | null>(null);
  const [loadingQr, setLoadingQr] = useState<boolean>(false);

  // Extended LINE features state
  const [prefs, setPrefs] = useState<LinePrefs>(() => {
    try {
      const raw = window.localStorage.getItem('line_prefs_v1');
      if (raw) {
        return { ...DEFAULT_LINE_PREFS, ...(JSON.parse(raw) as Partial<LinePrefs>) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_LINE_PREFS;
  });
  const updatePrefs = useCallback((patch: Partial<LinePrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem('line_prefs_v1', JSON.stringify(next));
      } catch {
        // quota full
      }
      return next;
    });
  }, []);
  const [msgLimit, setMsgLimit] = useState<number>(50);
  const [emojiOpen, setEmojiOpen] = useState<boolean>(false);
  const [addFriendOpen, setAddFriendOpen] = useState<boolean>(false);
  const [groupSquareOpen, setGroupSquareOpen] = useState<boolean>(false);
  const [toolsOpen, setToolsOpen] = useState<boolean>(false);
  const [threadParent, setThreadParent] = useState<LineMessage | null>(null);
  const [roomExtrasMode, setRoomExtrasMode] = useState<'albums' | 'notes' | 'events' | 'group_admin' | null>(null);
  const [inChatSearchOpen, setInChatSearchOpen] = useState<boolean>(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState<string>('');
  const [inChatMatchIdx, setInChatMatchIdx] = useState<number>(0);
  const [roomAnnouncement, setRoomAnnouncement] = useState<string>('');
  const [pendingMentions, setPendingMentions] = useState<Array<{ mid: string; displayName: string }>>([]);
  const [recording, setRecording] = useState<boolean>(false);
  const [editUserId, setEditUserId] = useState<string>('');
  const [savingUserId, setSavingUserId] = useState<boolean>(false);

  const msgEndRef = useRef<HTMLDivElement | null>(null);
  const qrPollRef = useRef<number | null>(null);
  const pwPollRef = useRef<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const prevUnreadRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const pinnedAnnouncementsRef = useRef<Record<string, string>>(prefs.pinnedAnnouncements);
  pinnedAnnouncementsRef.current = prefs.pinnedAnnouncements;
  const skipNextAutoScrollRef = useRef<boolean>(false);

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
    async (to: string, showSpinner = false, limitOverride?: number) => {
      if (!sessionId || !to) return;
      if (showSpinner) setLoadingMessages(true);
      setChatError('');
      try {
        const useLimit = limitOverride ?? msgLimit;
        const res = await fetch(
          `/api/line/messages?to=${encodeURIComponent(to)}&limit=${useLimit}`,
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
    [clearSession, msgLimit, sessionId],
  );

  // Reset per-room state and load announcements when activeChat changes
  useEffect(() => {
    setMsgLimit(50);
    setInChatSearchOpen(false);
    setInChatSearchQuery('');
    setInChatMatchIdx(0);
    setPendingMentions([]);
    setThreadParent(null);
    if (!activeChat || !sessionId || !profile) {
      setRoomAnnouncement('');
      return;
    }
    const localPinned = pinnedAnnouncementsRef.current[activeChat.mid];
    setRoomAnnouncement(localPinned || '');
    void fetch(`/api/line/room/announcements?to=${encodeURIComponent(activeChat.mid)}`, {
      headers: { 'x-line-session': sessionId },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { announcements?: Array<{ text: string }> } | null) => {
        const first = d?.announcements?.[0]?.text;
        if (first) setRoomAnnouncement(first);
      })
      .catch(() => {});
  }, [activeChat?.mid, profile, sessionId]);

  // Poll active conversation every 4s (when autoRefresh enabled and tab visible)
  useEffect(() => {
    if (!activeChat || !sessionId || !profile) return;
    void loadMessages(activeChat.mid, true);
    if (!prefs.autoRefresh) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadMessages(activeChat.mid, false);
      }
    }, 4000);
    return () => window.clearInterval(id);
  }, [activeChat, loadMessages, prefs.autoRefresh, profile, sessionId]);

  // Auto-refresh directory every 15s for real-time unread notifications
  useEffect(() => {
    if (!profile || !sessionId || !prefs.autoRefresh) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadDirectory();
      }
    }, 15000);
    return () => window.clearInterval(id);
  }, [loadDirectory, prefs.autoRefresh, profile, sessionId]);

  useEffect(() => {
    if (skipNextAutoScrollRef.current) {
      skipNextAutoScrollRef.current = false;
      return;
    }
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

  const sendDirectText = useCallback(
    async (text: string, relatedMessageId?: string, mentionsPayload?: Array<{ mid: string; start: number; end: number }>) => {
      if (!text || !activeChat || !sessionId) return false;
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
            ...(relatedMessageId ? { relatedMessageId } : {}),
            ...(mentionsPayload && mentionsPayload.length > 0 ? { mentions: mentionsPayload } : {}),
          }),
        });
        const data = (await res.json()) as { message?: LineMessage; error?: string };
        if (!res.ok || !data.message) {
          throw new Error(data.error || '送信に失敗しました。');
        }
        const replySrc = relatedMessageId ? messages.find((m) => m.id === relatedMessageId) || replyingTo : null;
        const nextMsg: LineMessage = replySrc
          ? {
              ...data.message,
              relatedMessageId: replySrc.id,
              replyPreview: {
                id: replySrc.id,
                senderName: replySrc.senderName || (activeChat.type === 'direct' ? activeChat.name : undefined),
                text: replySrc.text || `[${replySrc.kind}]`,
              },
            }
          : data.message;
        setMessages((prev) => [...prev, nextMsg]);
        setChats((prev) => {
          const idx = prev.findIndex((c) => c.mid === activeChat.mid);
          if (idx === -1) return prev;
          const updated = { ...prev[idx], lastMessage: text, lastTime: nextMsg.createdTime };
          return [updated, ...prev.filter((_, i) => i !== idx)];
        });
        return true;
      } catch (err) {
        setChatError(err instanceof Error ? err.message : '送信に失敗しました。');
        return false;
      } finally {
        setSending(false);
      }
    },
    [activeChat, messages, replyingTo, sessionId],
  );

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pendingAttachment && !uploading) {
      await handleSendAttachment();
      if (!composerText.trim()) return;
    }
    const text = composerText.trim();
    if (!text || !activeChat || !sessionId || sending) return;
    const mentionsPayload: Array<{ mid: string; start: number; end: number }> = [];
    for (const pm of pendingMentions) {
      const token = `@${pm.displayName}`;
      const start = text.indexOf(token);
      if (start >= 0) {
        mentionsPayload.push({ mid: pm.mid, start, end: start + token.length });
      }
    }
    const ok = await sendDirectText(text, replyingTo?.id, mentionsPayload);
    if (ok) {
      setComposerText('');
      setReplyingTo(null);
      setPendingMentions([]);
    }
  };

  const handleToggleVoiceRecord = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    if (!activeChat || !sessionId) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      audioChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mimeType = rec.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 200) return;
        const fileName = `voice-${Date.now()}.webm`;
        setUploading(true);
        const reader = new FileReader();
        reader.onload = () => {
          const dataBase64 = String(reader.result || '');
          void fetch('/api/line/messages/upload', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-line-session': sessionId,
            },
            body: JSON.stringify({
              to: activeChat.mid,
              kind: 'audio',
              fileName,
              mimeType,
              dataBase64,
            }),
          })
            .then(async (r) => {
              const d = (await r.json()) as { message?: LineMessage; error?: string };
              if (!r.ok || !d.message) throw new Error(d.error || '音声送信に失敗しました');
              setMessages((prev) => [...prev, d.message!]);
              showToast('音声メッセージを送信しました');
            })
            .catch((err) => showToast(err instanceof Error ? err.message : '音声送信に失敗しました'))
            .finally(() => setUploading(false));
        };
        reader.onerror = () => {
          setUploading(false);
          showToast('音声データの読み込みに失敗しました');
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
      showToast('録音中... もう一度押すと送信');
    } catch {
      showToast('マイクの使用が許可されませんでした');
    }
  };

  const handleMarkAllRead = async () => {
    if (!sessionId) return;
    const unreadMids = chats.filter((c) => c.unreadCount > 0).map((c) => c.mid);
    if (unreadMids.length === 0) {
      showToast('未読のトークはありません');
      return;
    }
    const lastMessageIds: Record<string, string> = {};
    if (activeChat && messages.length > 0) {
      const latestId = [...messages].reverse().find((m) => m.id)?.id;
      if (latestId) lastMessageIds[activeChat.mid] = latestId;
    }
    try {
      await fetch('/api/line/chats/mark-all-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({ mids: unreadMids, lastMessageIds }),
      });
      setChats((prev) => prev.map((c) => ({ ...c, unreadCount: 0 })));
      setServerTotalUnread(0);
      showToast('すべて既読にしました');
    } catch {
      showToast('既読処理に失敗しました');
    }
  };

  const handleSaveUserId = async () => {
    if (!sessionId || savingUserId) return;
    const trimmed = editUserId.trim();
    if (!trimmed) return;
    setSavingUserId(true);
    try {
      const res = await fetch('/api/line/profile/userid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({ userid: trimmed }),
      });
      const data = (await res.json()) as { userid?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'IDの設定に失敗しました');
      setProfileDetail((prev) => (prev ? { ...prev, userid: data.userid || trimmed } : prev));
      setEditUserId('');
      showToast('LINE IDを設定しました');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'IDの設定に失敗しました');
    } finally {
      setSavingUserId(false);
    }
  };

  const handlePinAnnouncement = async (text: string) => {
    if (!activeChat || !sessionId) return;
    setRoomAnnouncement(text);
    updatePrefs({
      pinnedAnnouncements: { ...prefs.pinnedAnnouncements, [activeChat.mid]: text },
    });
    try {
      await fetch('/api/line/room/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({ to: activeChat.mid, text }),
      });
    } catch {
      // local pin still saved
    }
    showToast('アナウンスに固定しました');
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

  const openProfileCard = useCallback(
    async (opts: {
      mid?: string;
      isSelf?: boolean;
      fallbackName?: string;
      fallbackPictureUrl?: string;
      isSquareMember?: boolean;
    }) => {
      if (!sessionId || !profile) return;
      const targetMid = opts.mid || profile.mid;
      const isSelf = Boolean(opts.isSelf || !targetMid || targetMid === profile.mid);
      setConfirmProfileBlock(false);
      setProfileModal({
        mid: targetMid,
        isSelf,
        fallbackName: opts.fallbackName || (isSelf ? profile.displayName : undefined),
        fallbackPictureUrl: opts.fallbackPictureUrl || (isSelf ? profile.pictureUrl : undefined),
        isSquareMember: opts.isSquareMember,
      });
      setProfileDetail({
        mid: targetMid,
        displayName: opts.fallbackName || (isSelf ? profile.displayName : targetMid.slice(0, 8)),
        statusMessage: isSelf ? profile.statusMessage : '',
        pictureUrl: opts.fallbackPictureUrl || (isSelf ? profile.pictureUrl : ''),
        isSelf,
        isSquareMember: opts.isSquareMember,
      });
      setLoadingProfile(true);
      try {
        const qs = new URLSearchParams();
        if (!isSelf) qs.set('mid', targetMid);
        if (opts.fallbackName) qs.set('name', opts.fallbackName);
        if (opts.fallbackPictureUrl) qs.set('pictureUrl', opts.fallbackPictureUrl);
        const res = await fetch(`/api/line/profile/detail?${qs.toString()}`, {
          headers: { 'x-line-session': sessionId },
        });
        if (res.status === 401) {
          clearSession();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as {
            mid: string;
            displayName: string;
            statusMessage: string;
            pictureUrl: string;
            coverUrl?: string;
            userid?: string;
            phone?: string;
            birthday?: string;
            isSelf: boolean;
            isSquareMember?: boolean;
          };
          setProfileDetail(data);
          if (data.isSelf) {
            setProfile((prev) =>
              prev
                ? {
                    ...prev,
                    displayName: data.displayName || prev.displayName,
                    statusMessage: data.statusMessage ?? prev.statusMessage,
                    pictureUrl: data.pictureUrl || prev.pictureUrl,
                  }
                : prev,
            );
          }
        }
      } catch {
        // keep optimistic preview
      } finally {
        setLoadingProfile(false);
      }
    },
    [clearSession, profile, sessionId],
  );

  const openProfileEdit = useCallback(() => {
    const baseName = profileDetail?.isSelf ? profileDetail.displayName : profile?.displayName || '';
    const baseStatus = profileDetail?.isSelf ? profileDetail.statusMessage : profile?.statusMessage || '';
    setEditDisplayName(baseName);
    setEditStatusMessage(baseStatus);
    setProfileEditOpen(true);
  }, [profile, profileDetail]);

  const handleSaveProfile = useCallback(async () => {
    if (!sessionId || savingProfile) return;
    const trimmedName = editDisplayName.trim();
    if (!trimmedName) {
      showToast('名前を入力してください');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetch('/api/line/profile/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({
          displayName: trimmedName,
          statusMessage: editStatusMessage.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; profile?: LineProfile; error?: string };
      if (!res.ok) throw new Error(data.error || '更新に失敗しました。');
      if (data.profile) {
        setProfile(data.profile);
        setProfileDetail((prev) =>
          prev && prev.isSelf
            ? {
                ...prev,
                displayName: data.profile!.displayName,
                statusMessage: data.profile!.statusMessage,
              }
            : prev,
        );
      }
      setProfileEditOpen(false);
      showToast('プロフィールを更新しました');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新に失敗しました');
    } finally {
      setSavingProfile(false);
    }
  }, [editDisplayName, editStatusMessage, savingProfile, sessionId, showToast]);

  const openQrTicketModal = useCallback(
    async (refresh = false) => {
      if (!sessionId) return;
      setQrModalOpen(true);
      setLoadingQr(true);
      try {
        const res = await fetch(`/api/line/profile/qr${refresh ? '?refresh=1' : ''}`, {
          headers: { 'x-line-session': sessionId },
        });
        if (res.status === 401) {
          clearSession();
          return;
        }
        const data = (await res.json()) as { ticketUrl?: string; qrDataUrl?: string; error?: string };
        if (!res.ok || !data.qrDataUrl) {
          throw new Error(data.error || 'QRコードを取得できませんでした。');
        }
        setQrTicketData({ ticketUrl: data.ticketUrl || '', qrDataUrl: data.qrDataUrl });
        if (refresh) showToast('QRコードを更新しました');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'QR取得に失敗しました');
      } finally {
        setLoadingQr(false);
      }
    },
    [clearSession, sessionId, showToast],
  );

  const openRoomInfoDrawer = useCallback(async () => {
    if (!sessionId || !activeChat) return;
    setRoomInfoOpen(true);
    setRoomInfoSubView('menu');
    setConfirmRoomAction(null);
    setLoadingRoomInfo(true);
    try {
      const res = await fetch(`/api/line/room/info?to=${encodeURIComponent(activeChat.mid)}`, {
        headers: { 'x-line-session': sessionId },
      });
      if (res.status === 401) {
        clearSession();
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          mid: string;
          type: 'direct' | 'group' | 'square';
          memberCount: number;
          members: Array<{
            mid: string;
            displayName: string;
            pictureUrl: string;
            statusMessage?: string;
            isSelf?: boolean;
            role?: string;
          }>;
          inviteUrl: string;
        };
        setRoomInfo(data);
        if (data.memberCount > 0 && activeChat.type !== 'direct') {
          setActiveChat((prev) =>
            prev && prev.mid === data.mid ? { ...prev, memberCount: data.memberCount } : prev,
          );
        }
      }
    } catch {
      // keep existing info
    } finally {
      setLoadingRoomInfo(false);
    }
  }, [activeChat, clearSession, sessionId]);

  const handleRoomAction = useCallback(
    async (targetMid: string, action: 'mute' | 'unmute' | 'block' | 'leave') => {
      if (!sessionId || !targetMid || roomActionBusy) return;
      setRoomActionBusy(true);
      try {
        const res = await fetch('/api/line/room/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
          body: JSON.stringify({ to: targetMid, action }),
        });
        const data = (await res.json()) as { ok?: boolean; muted?: boolean; error?: string };
        if (!res.ok) throw new Error(data.error || '操作に失敗しました。');
        if (action === 'mute' || action === 'unmute') {
          setMutedRooms((prev) => {
            const next = new Set(prev);
            if (action === 'mute') next.add(targetMid);
            else next.delete(targetMid);
            return next;
          });
          showToast(action === 'mute' ? '通知をオフにしました' : '通知をオンにしました');
        } else if (action === 'block') {
          setConfirmRoomAction(null);
          setConfirmProfileBlock(false);
          setRoomInfoOpen(false);
          setProfileModal(null);
          showToast('ブロックしました');
          void loadDirectory();
        } else if (action === 'leave') {
          setConfirmRoomAction(null);
          setRoomInfoOpen(false);
          setActiveChat(null);
          setChats((prev) => prev.filter((c) => c.mid !== targetMid));
          showToast('トークから退会しました');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : '操作に失敗しました');
      } finally {
        setRoomActionBusy(false);
      }
    },
    [loadDirectory, roomActionBusy, sessionId, showToast],
  );

  const roomMediaMessages = useMemo(
    () => messages.filter((m) => (m.kind === 'image' || m.kind === 'video') && (m.mediaUrl || m.downloadUrl)),
    [messages],
  );

  const roomFileMessages = useMemo(
    () => messages.filter((m) => m.kind === 'file' && m.downloadUrl),
    [messages],
  );

  const roomLinks = useMemo(() => {
    const out: Array<{ url: string; senderName: string; createdTime: number }> = [];
    const seen = new Set<string>();
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (!m.text) continue;
      const matches = m.text.match(URL_MATCH_RE);
      if (!matches) continue;
      for (const raw of matches) {
        const cleaned = raw.replace(/[.,!?:;)]+$/, '');
        if (!cleaned || !isSafeHttpUrl(cleaned) || seen.has(cleaned)) continue;
        seen.add(cleaned);
        out.push({
          url: cleaned,
          senderName: m.isMyMessage ? profile?.displayName || '自分' : m.senderName || activeChat?.name || 'メンバー',
          createdTime: m.createdTime,
        });
      }
    }
    return out;
  }, [activeChat?.name, messages, profile?.displayName]);

  const handleOpenKeepMemo = useCallback(() => {
    if (!profile) return;
    setProfileModal(null);
    setMainTab('chats');
    setActiveChat({
      mid: profile.mid,
      name: 'Keepメモ',
      type: 'direct',
      pictureUrl: profile.pictureUrl,
    });
  }, [profile]);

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

  // Trigger notification chime / desktop notification when unread increases
  useEffect(() => {
    if (!profile) {
      prevUnreadRef.current = null;
      return;
    }
    if (prevUnreadRef.current !== null && totalUnread > prevUnreadRef.current) {
      if (prefs.soundEnabled) playChime();
      if (prefs.desktopNotify) {
        showDesktopNotification('LINE 新着メッセージ', `未読メッセージが ${totalUnread} 件あります`);
      }
    }
    prevUnreadRef.current = totalUnread;
  }, [prefs.desktopNotify, prefs.soundEnabled, profile, totalUnread]);

  const activeStickerPackage = useMemo(
    () =>
      stickerPackages.find((p) => p.packageId === activeStickerPkgId) ||
      stickerPackages[0] ||
      null,
    [activeStickerPkgId, stickerPackages],
  );

  const filteredFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = !q
      ? friends
      : friends.filter(
          (f) =>
            (prefs.nicknames[f.mid] || f.displayName).toLowerCase().includes(q) ||
            f.statusMessage.toLowerCase().includes(q),
        );
    const favSet = new Set(prefs.favoriteFriends);
    return [...list].sort((a, b) => Number(favSet.has(b.mid)) - Number(favSet.has(a.mid)));
  }, [friends, prefs.favoriteFriends, prefs.nicknames, searchQuery]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hiddenSet = new Set(prefs.hiddenChats);
    const pinnedSet = new Set(prefs.pinnedChats);
    const favSet = new Set(prefs.favoriteFriends);
    const visible = chats.filter((c) => !hiddenSet.has(c.mid));
    const byType =
      chatFilter === 'all'
        ? visible
        : chatFilter === 'unread'
          ? visible.filter((c) => c.unreadCount > 0)
          : chatFilter === 'favorite'
            ? visible.filter((c) => pinnedSet.has(c.mid) || favSet.has(c.mid))
            : visible.filter((c) => c.type === chatFilter);
    const matched = !q
      ? byType
      : byType.filter(
          (c) =>
            (prefs.nicknames[c.mid] || c.name).toLowerCase().includes(q) ||
            c.lastMessage.toLowerCase().includes(q),
        );
    return [...matched].sort((a, b) => Number(pinnedSet.has(b.mid)) - Number(pinnedSet.has(a.mid)));
  }, [chatFilter, chats, prefs.favoriteFriends, prefs.hiddenChats, prefs.nicknames, prefs.pinnedChats, searchQuery]);

  // In-chat keyword search matches
  const inChatMatches = useMemo(() => {
    const q = inChatSearchQuery.trim().toLowerCase();
    if (!q) return [] as string[];
    return messages
      .filter((m) => !hiddenMsgIds.has(m.id) && (m.text || '').toLowerCase().includes(q))
      .map((m) => m.id);
  }, [hiddenMsgIds, inChatSearchQuery, messages]);

  const mentionMatch = useMemo(() => {
    const m = composerText.match(/@([^\s@]{0,20})$/);
    if (!m) return null;
    const kw = m[1].toLowerCase();
    const pool =
      roomInfo && roomInfo.mid === activeChat?.mid && roomInfo.members.length > 0
        ? roomInfo.members.map((x) => ({ mid: x.mid, displayName: x.displayName }))
        : friends.map((x) => ({ mid: x.mid, displayName: x.displayName }));
    const hits = pool.filter((u) => u.displayName.toLowerCase().includes(kw)).slice(0, 6);
    return hits.length > 0 ? { queryLen: m[0].length, hits } : null;
  }, [activeChat?.mid, composerText, friends, roomInfo]);

  const activeWallpaper = useMemo(
    () => CHAT_WALLPAPER_PRESETS.find((p) => p.id === prefs.wallpaper) || CHAT_WALLPAPER_PRESETS[0],
    [prefs.wallpaper],
  );
  const msgFontClass =
    prefs.fontSize === 'sm' ? 'text-[12.5px]' : prefs.fontSize === 'lg' ? 'text-[16px]' : 'text-[14px]';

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
            <button
              type="button"
              onClick={() => void openProfileCard({ isSelf: true })}
              title={`${profile.displayName}（プロフィール）`}
              aria-label="マイプロフィール"
              className="mb-1 rounded-full transition-transform hover:scale-105 cursor-pointer"
            >
              <Avatar src={profile.pictureUrl} name={profile.displayName} size={34} />
            </button>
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
            <div className="flex items-center gap-1">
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
                onClick={() => setAddFriendOpen(true)}
                title="友だち追加"
                aria-label="友だち追加"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setGroupSquareOpen(true)}
                title="グループ・オプチャ作成/検索"
                aria-label="グループ・オプチャ"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
              >
                <Users className="h-4 w-4" />
              </button>
              {mainTab === 'chats' && (
                <button
                  type="button"
                  onClick={() => void handleMarkAllRead()}
                  title="一括既読"
                  aria-label="一括既読"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#06C755] cursor-pointer"
                >
                  <CheckCheck className="h-4 w-4" />
                </button>
              )}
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
              <div className="flex gap-0.5 overflow-x-auto rounded-lg bg-[#F3F4F6] p-0.5 text-[10.5px] font-semibold">
                {(
                  [
                    { id: 'all', label: 'すべて', unread: totalUnread },
                    { id: 'unread', label: '未読', unread: unreadByType.all },
                    { id: 'favorite', label: '★', unread: 0 },
                    { id: 'direct', label: '友だち', unread: unreadByType.direct },
                    { id: 'group', label: 'グループ', unread: unreadByType.group },
                    { id: 'square', label: 'オプチャ', unread: unreadByType.square },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setChatFilter(f.id)}
                    className={`flex shrink-0 items-center justify-center gap-0.5 rounded-md px-1.5 py-1 transition-colors whitespace-nowrap cursor-pointer ${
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
                <button
                  type="button"
                  onClick={() => void openProfileCard({ isSelf: true })}
                  className="flex w-full items-center gap-3 border-b border-[#F3F4F6] px-3.5 py-3 text-left transition-colors hover:bg-[#F5F6F8] cursor-pointer"
                >
                  <Avatar src={profile.pictureUrl} name={profile.displayName} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-[#111827]">
                      {profile.displayName}
                    </div>
                    {profile.statusMessage && (
                      <div className="truncate text-xs text-[#6B7280]">{profile.statusMessage}</div>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                </button>
                <div className="px-3.5 pt-2.5 pb-1 text-[11px] font-semibold text-[#6B7280]">
                  友だち {filteredFriends.length}
                </div>
                {filteredFriends.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-[#9CA3AF]">
                    {loadingList ? '読み込み中...' : '友だちが見つかりません'}
                  </p>
                ) : (
                  filteredFriends.map((f) => (
                    <div
                      key={f.mid}
                      className={`flex w-full items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#F5F6F8] ${
                        activeChat?.mid === f.mid ? 'bg-[#ECFDF3]' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          void openProfileCard({
                            mid: f.mid,
                            isSelf: false,
                            fallbackName: f.displayName,
                            fallbackPictureUrl: f.pictureUrl,
                          })
                        }
                        aria-label={`${f.displayName}のプロフィール`}
                        className="shrink-0 rounded-full transition-transform hover:scale-105 cursor-pointer"
                      >
                        <Avatar src={f.pictureUrl} name={f.displayName} size={42} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveChat({
                            mid: f.mid,
                            name: f.displayName,
                            type: 'direct',
                            pictureUrl: f.pictureUrl,
                          })
                        }
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="truncate text-[13.5px] font-semibold text-[#111827]">
                          {prefs.nicknames[f.mid] || f.displayName}
                        </div>
                        {f.statusMessage && (
                          <div className="truncate text-xs text-[#6B7280]">{f.statusMessage}</div>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const has = prefs.favoriteFriends.includes(f.mid);
                          updatePrefs({
                            favoriteFriends: has
                              ? prefs.favoriteFriends.filter((id) => id !== f.mid)
                              : [...prefs.favoriteFriends, f.mid],
                          });
                        }}
                        title="お気に入り"
                        aria-label="お気に入り切替"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            prefs.favoriteFriends.includes(f.mid)
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-[#9CA3AF]'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void openProfileCard({
                            mid: f.mid,
                            isSelf: false,
                            fallbackName: f.displayName,
                            fallbackPictureUrl: f.pictureUrl,
                          })
                        }
                        title="プロフィールを表示"
                        aria-label={`${f.displayName}のプロフィールを表示`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#9CA3AF] hover:bg-black/5 hover:text-[#374151] cursor-pointer"
                      >
                        <UserIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            ) : filteredChats.length === 0 && missingFriendsForTalkTab.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-[#9CA3AF]">
                {loadingList ? '読み込み中...' : 'トーク履歴がありません'}
              </p>
            ) : (
              <div>
                {filteredChats.map((c) => {
                  const isPinned = prefs.pinnedChats.includes(c.mid);
                  return (
                    <div
                      key={c.mid}
                      className={`group flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F5F6F8] ${
                        activeChat?.mid === c.mid ? 'bg-[#ECFDF3]' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setActiveChat({
                            mid: c.mid,
                            name: prefs.nicknames[c.mid] || c.name,
                            type: c.type,
                            memberCount: c.memberCount,
                            pictureUrl: c.pictureUrl,
                          })
                        }
                        className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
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
                              {isPinned && <Pin className="h-3 w-3 shrink-0 text-[#06C755]" />}
                              <span className="truncate">{prefs.nicknames[c.mid] || c.name}</span>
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
                      <div className="hidden shrink-0 flex-col gap-0.5 group-hover:flex">
                        <button
                          type="button"
                          onClick={() =>
                            updatePrefs({
                              pinnedChats: isPinned
                                ? prefs.pinnedChats.filter((id) => id !== c.mid)
                                : [c.mid, ...prefs.pinnedChats],
                            })
                          }
                          title={isPinned ? 'ピン解除' : 'ピン留め'}
                          className="rounded p-1 text-[#9CA3AF] hover:bg-black/5 hover:text-[#06C755] cursor-pointer"
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updatePrefs({ hiddenChats: [...prefs.hiddenChats, c.mid] });
                            if (activeChat?.mid === c.mid) setActiveChat(null);
                            showToast('トークを非表示にしました');
                          }}
                          title="非表示"
                          className="rounded p-1 text-[#9CA3AF] hover:bg-black/5 hover:text-[#EF4444] cursor-pointer"
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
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

        {/* Right Active Talk Room (Customizable Wallpaper) */}
        <main
          className={`relative flex min-h-0 flex-1 flex-col ${activeWallpaper.bgClass} ${
            activeChat ? 'flex' : 'hidden md:flex'
          }`}
        >
          {activeChat && prefs.wallpaperImage && (
            <img
              src={prefs.wallpaperImage}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
            />
          )}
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
                  <button
                    type="button"
                    onClick={() => {
                      if (activeChat.type === 'direct') {
                        void openProfileCard({
                          mid: activeChat.mid,
                          isSelf: activeChat.mid === profile.mid,
                          fallbackName: activeChat.name,
                          fallbackPictureUrl: activeChat.pictureUrl,
                        });
                      } else {
                        void openRoomInfoDrawer();
                      }
                    }}
                    className="flex min-w-0 items-center gap-2.5 rounded-lg px-1 py-0.5 text-left transition-colors hover:bg-black/5 cursor-pointer"
                  >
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
                  </button>
                </div>
                <div className="relative z-10 flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setInChatSearchOpen((v) => !v)}
                    aria-label="トーク内検索"
                    title="トーク内検索"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-black/10 cursor-pointer ${
                      inChatSearchOpen ? 'bg-black/10' : ''
                    }`}
                  >
                    <Search className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadMessages(activeChat.mid, true)}
                    aria-label="メッセージを更新"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-black/10 cursor-pointer"
                  >
                    <RefreshCw className={`h-4 w-4 ${loadingMessages ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void openRoomInfoDrawer()}
                    aria-label="トークメニュー"
                    title="トークメニュー"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-black/10 cursor-pointer"
                  >
                    <Menu className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* In-Chat Search Bar */}
              {inChatSearchOpen && (
                <div className="relative z-10 flex shrink-0 items-center gap-2 border-b border-black/10 bg-white/95 px-3 py-2 text-xs">
                  <Search className="h-3.5 w-3.5 text-[#6B7280]" />
                  <input
                    autoFocus
                    value={inChatSearchQuery}
                    onChange={(e) => {
                      setInChatSearchQuery(e.target.value);
                      setInChatMatchIdx(0);
                    }}
                    placeholder="メッセージ内を検索..."
                    className="flex-1 bg-transparent text-[#111827] outline-none"
                  />
                  {inChatSearchQuery.trim() && (
                    <span className="text-[#6B7280] tabular-nums">
                      {inChatMatches.length > 0 ? `${inChatMatchIdx + 1}/${inChatMatches.length}` : '0件'}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={inChatMatches.length === 0}
                    onClick={() => {
                      const next = (inChatMatchIdx - 1 + inChatMatches.length) % inChatMatches.length;
                      setInChatMatchIdx(next);
                      document.getElementById(`msg-${inChatMatches[next]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="rounded p-1 hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={inChatMatches.length === 0}
                    onClick={() => {
                      const next = (inChatMatchIdx + 1) % inChatMatches.length;
                      setInChatMatchIdx(next);
                      document.getElementById(`msg-${inChatMatches[next]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="rounded p-1 hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInChatSearchOpen(false);
                      setInChatSearchQuery('');
                    }}
                    className="rounded p-1 hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Pinned Announcement Bar */}
              {roomAnnouncement && (
                <div className="relative z-10 flex shrink-0 items-center gap-2 border-b border-black/10 bg-white/90 px-3 py-1.5 text-xs text-[#111827] backdrop-blur-sm">
                  <Pin className="h-3.5 w-3.5 shrink-0 text-[#06C755]" />
                  <span className="min-w-0 flex-1 truncate font-medium">{roomAnnouncement}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRoomAnnouncement('');
                      const nextMap = { ...prefs.pinnedAnnouncements };
                      delete nextMap[activeChat.mid];
                      updatePrefs({ pinnedAnnouncements: nextMap });
                    }}
                    aria-label="アナウンスを閉じる"
                    className="rounded p-0.5 text-[#6B7280] hover:bg-black/5 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Message Timeline */}
              <div className="relative z-10 min-h-0 flex-1 overflow-y-auto px-3.5 py-4 space-y-2.5">
                {messages.length >= msgLimit && msgLimit < 100 && (
                  <div className="flex justify-center pb-2">
                    <button
                      type="button"
                      onClick={() => {
                        skipNextAutoScrollRef.current = true;
                        const next = Math.min(100, msgLimit + 50);
                        setMsgLimit(next);
                        void loadMessages(activeChat.mid, true, next);
                      }}
                      className="rounded-full bg-white/85 px-3.5 py-1 text-[11px] font-semibold text-[#374151] shadow-xs hover:bg-white cursor-pointer"
                    >
                      さらに古いメッセージを読み込む
                    </button>
                  </div>
                )}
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
                          id={m.id ? `msg-${m.id}` : undefined}
                          key={m.id || `${m.createdTime}-${m.text}`}
                          className={`group flex items-end gap-1.5 ${
                            m.isMyMessage ? 'justify-end' : 'justify-start'
                          } ${inChatMatches.includes(m.id) ? 'rounded-xl bg-[#FEF08A]/45 p-1 -m-1' : ''}`}
                        >
                          {!m.isMyMessage && (
                            <button
                              type="button"
                              onClick={() =>
                                void openProfileCard({
                                  mid: m.from || (activeChat.type === 'direct' ? activeChat.mid : ''),
                                  isSelf: false,
                                  fallbackName: senderDisplayName,
                                  fallbackPictureUrl: senderPic,
                                  isSquareMember: activeChat.type === 'square',
                                })
                              }
                              aria-label={`${senderDisplayName}のプロフィール`}
                              className="shrink-0 rounded-full transition-transform hover:scale-105 cursor-pointer"
                            >
                              <Avatar src={senderPic} name={senderDisplayName} size={32} />
                            </button>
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
                              <button
                                type="button"
                                onClick={() =>
                                  void openProfileCard({
                                    mid: m.from,
                                    isSelf: false,
                                    fallbackName: senderDisplayName,
                                    fallbackPictureUrl: senderPic,
                                    isSquareMember: activeChat.type === 'square',
                                  })
                                }
                                className="mb-0.5 px-1 text-[11px] font-semibold text-[#1F2937]/85 hover:underline cursor-pointer"
                              >
                                {senderDisplayName}
                              </button>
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
                                className={`whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 ${msgFontClass} leading-snug text-[#111827] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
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

              {/* @Mention Autocomplete */}
              {mentionMatch && (
                <div className="relative z-10 flex shrink-0 gap-1 overflow-x-auto border-t border-[#E5E7EB] bg-white px-3 py-1.5">
                  {mentionMatch.hits.map((u) => (
                    <button
                      key={u.mid}
                      type="button"
                      onClick={() => {
                        setComposerText(
                          (prev) => `${prev.slice(0, prev.length - mentionMatch.queryLen)}@${u.displayName} `,
                        );
                        setPendingMentions((prev) =>
                          prev.some((x) => x.mid === u.mid) ? prev : [...prev, u],
                        );
                        composerInputRef.current?.focus();
                      }}
                      className="shrink-0 rounded-full border border-[#D1FAE5] bg-[#ECFDF3] px-2.5 py-1 text-xs font-semibold text-[#047857] hover:bg-[#DCFCE7] cursor-pointer"
                    >
                      @{u.displayName}
                    </button>
                  ))}
                </div>
              )}

              {/* Emoji Picker */}
              {emojiOpen && (
                <div className="relative z-10 shrink-0">
                  <EmojiPickerPopover
                    onInsertEmoji={(em) => setComposerText((prev) => `${prev}${em}`)}
                    onClose={() => setEmojiOpen(false)}
                  />
                </div>
              )}

              {/* Message Composer with Tools, Sticker, Emoji, Voice, Image & File Upload */}
              <form
                onSubmit={handleSendMessage}
                className="relative z-10 flex shrink-0 items-end gap-1 border-t border-[#E5E7EB] bg-white px-2 py-2.5"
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
                  onClick={() => setToolsOpen(true)}
                  title="位置情報・連絡先・投票・あみだくじ"
                  aria-label="トークツール"
                  className="flex h-[38px] w-[32px] shrink-0 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
                >
                  <Wrench className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmojiOpen(false);
                    setStickerOpen((v) => !v);
                  }}
                  title="スタンプを送信"
                  aria-label="スタンプを送信"
                  className={`flex h-[38px] w-[32px] shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
                    stickerOpen
                      ? 'bg-[#ECFDF3] text-[#06C755]'
                      : 'text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]'
                  }`}
                >
                  <Smile className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStickerOpen(false);
                    setEmojiOpen((v) => !v);
                  }}
                  title="絵文字を挿入"
                  aria-label="絵文字を挿入"
                  className={`flex h-[38px] w-[30px] shrink-0 items-center justify-center rounded-full text-sm transition-colors cursor-pointer ${
                    emojiOpen ? 'bg-[#ECFDF3]' : 'hover:bg-[#F3F4F6]'
                  }`}
                >
                  😀
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => imageInputRef.current?.click()}
                  title="画像・動画を送信"
                  aria-label="画像・動画を送信"
                  className="flex h-[38px] w-[32px] shrink-0 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] disabled:opacity-50 cursor-pointer"
                >
                  <ImageIcon className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  title="ファイルを送信"
                  aria-label="ファイルを送信"
                  className="flex h-[38px] w-[32px] shrink-0 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] disabled:opacity-50 cursor-pointer"
                >
                  <Paperclip className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => void handleToggleVoiceRecord()}
                  title={recording ? '録音を停止して送信' : '音声メッセージ録音'}
                  aria-label={recording ? '録音停止' : '音声メッセージ録音'}
                  className={`flex h-[38px] w-[32px] shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
                    recording
                      ? 'bg-[#FEE2E2] text-[#DC2626]'
                      : 'text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]'
                  }`}
                >
                  {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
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
                        : 'メッセージを入力（@でメンション）'
                  }
                  className="max-h-28 min-h-[38px] flex-1 resize-none rounded-2xl bg-[#F3F4F6] px-3.5 py-2 text-[14px] text-[#111827] placeholder-[#9CA3AF] outline-none focus:ring-2 focus:ring-[#06C755]/25"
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
        <LineSettingsModal
          sessionId={sessionId}
          prefs={prefs}
          onUpdatePrefs={updatePrefs}
          sessionAccessToken={sessionAccessToken}
          sessionExportJson={sessionExportJson}
          copiedToken={copiedToken}
          copiedExport={copiedExport}
          onCopyToken={() => void handleCopyToken()}
          onCopyExport={() => void handleCopyExport()}
          onLogout={() => void handleLogout()}
          chats={chats}
          messages={messages}
          onClose={() => setSettingsOpen(false)}
          showToast={showToast}
        />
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
                  onClick={() => {
                    setThreadParent(actionMenuMsg);
                    setActionMenuMsg(null);
                  }}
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

      {/* Room Info Drawer (IMG_0155 OpenChat / IMG_0156 Talk & Group) */}
      {roomInfoOpen && activeChat && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          onClick={() => setRoomInfoOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-sm flex-col bg-white text-[#111827] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex h-13 shrink-0 items-center gap-2 border-b border-[#F3F4F6] px-3">
              <button
                type="button"
                onClick={() => {
                  if (roomInfoSubView !== 'menu') {
                    setRoomInfoSubView('menu');
                  } else {
                    setRoomInfoOpen(false);
                  }
                }}
                aria-label="戻る"
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F3F4F6] cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex-1 truncate text-[16px] font-bold">
                {roomInfoSubView === 'menu'
                  ? `${activeChat.name}${
                      activeChat.type !== 'direct' && (roomInfo?.memberCount || activeChat.memberCount)
                        ? `(${roomInfo?.memberCount || activeChat.memberCount})`
                        : ''
                    }`
                  : roomInfoSubView === 'members'
                    ? 'メンバー'
                    : roomInfoSubView === 'media'
                      ? '写真・動画'
                      : roomInfoSubView === 'links'
                        ? 'リンク'
                        : roomInfoSubView === 'files'
                          ? 'ファイル'
                          : 'ノート'}
              </div>
              <button
                type="button"
                onClick={() => setRoomInfoOpen(false)}
                aria-label="閉じる"
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 overflow-y-auto">
              {roomInfoSubView === 'menu' ? (
                <div>
                  {/* Top action icons row */}
                  <div
                    className={`grid gap-2 px-4 py-5 border-b border-[#F3F4F6] ${
                      activeChat.type === 'direct' ? 'grid-cols-3' : 'grid-cols-4'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={roomActionBusy}
                      onClick={() =>
                        void handleRoomAction(
                          activeChat.mid,
                          mutedRooms.has(activeChat.mid) ? 'unmute' : 'mute',
                        )
                      }
                      className="flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111827] hover:opacity-70 cursor-pointer"
                    >
                      {mutedRooms.has(activeChat.mid) ? (
                        <Bell className="h-6 w-6 stroke-[1.6]" />
                      ) : (
                        <BellOff className="h-6 w-6 stroke-[1.6]" />
                      )}
                      <span>{mutedRooms.has(activeChat.mid) ? '通知オン' : '通知オフ'}</span>
                    </button>

                    {activeChat.type !== 'direct' && (
                      <button
                        type="button"
                        onClick={() => setRoomInfoSubView('members')}
                        className="flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111827] hover:opacity-70 cursor-pointer"
                      >
                        <Users className="h-6 w-6 stroke-[1.6]" />
                        <span>メンバー</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (roomInfo?.inviteUrl) {
                          void navigator.clipboard.writeText(roomInfo.inviteUrl).then(
                            () => showToast('招待リンクをコピーしました'),
                            () => showToast('招待リンクのコピーに失敗しました'),
                          );
                        } else if (activeChat.type === 'direct') {
                          void openQrTicketModal(false);
                        } else {
                          showToast('招待リンクは取得できませんでした');
                        }
                      }}
                      className="flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111827] hover:opacity-70 cursor-pointer"
                    >
                      <UserPlus className="h-6 w-6 stroke-[1.6]" />
                      <span>招待</span>
                    </button>

                    {activeChat.type === 'direct' ? (
                      <button
                        type="button"
                        disabled={activeChat.mid === profile.mid}
                        onClick={() => setConfirmRoomAction('block')}
                        className="flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111827] hover:opacity-70 disabled:opacity-40 cursor-pointer"
                      >
                        <Ban className="h-6 w-6 stroke-[1.6]" />
                        <span>ブロック</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRoomAction('leave')}
                        className="flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111827] hover:opacity-70 cursor-pointer"
                      >
                        <LogOut className="h-6 w-6 stroke-[1.6]" />
                        <span>退会</span>
                      </button>
                    )}
                  </div>

                  {/* Inline confirm for block / leave */}
                  {confirmRoomAction && (
                    <div className="mx-4 my-3 rounded-xl bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                      <div className="font-bold">
                        {confirmRoomAction === 'block'
                          ? `${activeChat.name} をブロックしますか？`
                          : `${activeChat.name} から退会しますか？`}
                      </div>
                      <div className="mt-2.5 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmRoomAction(null)}
                          className="rounded-lg bg-white px-3 py-1 font-semibold text-[#374151] cursor-pointer"
                        >
                          キャンセル
                        </button>
                        <button
                          type="button"
                          disabled={roomActionBusy}
                          onClick={() => void handleRoomAction(activeChat.mid, confirmRoomAction)}
                          className="rounded-lg bg-[#DC2626] px-3 py-1 font-bold text-white disabled:opacity-60 cursor-pointer"
                        >
                          {confirmRoomAction === 'block' ? 'ブロック' : '退会する'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Displaying profile row for 1:1 / Group (IMG_0156) */}
                  {activeChat.type !== 'square' && (
                    <button
                      type="button"
                      onClick={() => {
                        setRoomInfoOpen(false);
                        void openProfileCard({ isSelf: true });
                      }}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                    >
                      <UserIcon className="h-5 w-5 shrink-0 text-[#374151]" />
                      <span className="flex-1 text-[14px] font-medium">表示中のプロフィール</span>
                      <div className="flex items-center gap-2">
                        <Avatar src={profile.pictureUrl} name={profile.displayName} size={24} />
                        <span className="max-w-[90px] truncate text-xs text-[#6B7280]">
                          {profile.displayName}
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                    </button>
                  )}

                  {/* Photos & Videos row with preview */}
                  <button
                    type="button"
                    onClick={() => setRoomInfoSubView('media')}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                  >
                    <ImageIcon className="h-5 w-5 shrink-0 text-[#374151]" />
                    <span className="flex-1 text-[14px] font-medium">写真・動画</span>
                    {roomMediaMessages.length > 0 && (
                      <span className="text-xs text-[#9CA3AF] tabular-nums">
                        {roomMediaMessages.length}
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                  </button>
                  {roomMediaMessages.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[#9CA3AF]">
                      写真や動画はありません
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-1 px-4 pb-3">
                      {roomMediaMessages.slice(0, 4).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setLightboxMedia({
                              url: isSafeMediaUrl(m.downloadUrl) ? m.downloadUrl! : m.mediaUrl!,
                              downloadUrl: isSafeMediaUrl(m.downloadUrl) ? m.downloadUrl : undefined,
                              name: m.fileName || 'メディア',
                            })
                          }
                          className="aspect-square overflow-hidden rounded-md bg-[#F3F4F6] cursor-pointer"
                        >
                          <img
                            src={m.mediaUrl || m.downloadUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Album row for 1:1 / Group (IMG_0156) */}
                  {activeChat.type !== 'square' && (
                    <>
                      <div className="h-px bg-[#F3F4F6]" />
                      <button
                        type="button"
                        onClick={() => setRoomExtrasMode('albums')}
                        className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                      >
                        <ImageIcon className="h-5 w-5 shrink-0 text-[#374151]" />
                        <span className="flex-1 text-[14px] font-medium">アルバム</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                      </button>
                      <div className="px-4 pb-4 text-center text-xs text-[#9CA3AF]">
                        大切な写真はアルバムを作成してシェアしよう。
                      </div>
                    </>
                  )}

                  <div className="h-px bg-[#F3F4F6]" />

                  <button
                    type="button"
                    onClick={() => setRoomExtrasMode('notes')}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                  >
                    <FileText className="h-5 w-5 shrink-0 text-[#374151]" />
                    <span className="flex-1 text-[14px] font-medium">ノート</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setRoomExtrasMode('events')}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                  >
                    <Calendar className="h-5 w-5 shrink-0 text-[#374151]" />
                    <span className="flex-1 text-[14px] font-medium">イベント</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                  </button>

                  {activeChat.type === 'group' && (
                    <button
                      type="button"
                      onClick={() => setRoomExtrasMode('group_admin')}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                    >
                      <Users className="h-5 w-5 shrink-0 text-[#374151]" />
                      <span className="flex-1 text-[14px] font-medium">グループ管理（名前変更・招待・削除）</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setRoomInfoSubView('links')}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                  >
                    <Link2 className="h-5 w-5 shrink-0 text-[#374151]" />
                    <span className="flex-1 text-[14px] font-medium">リンク</span>
                    {roomLinks.length > 0 && (
                      <span className="text-xs text-[#9CA3AF] tabular-nums">{roomLinks.length}</span>
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setRoomInfoSubView('files')}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                  >
                    <FolderOpen className="h-5 w-5 shrink-0 text-[#374151]" />
                    <span className="flex-1 text-[14px] font-medium">ファイル</span>
                    {roomFileMessages.length > 0 && (
                      <span className="text-xs text-[#9CA3AF] tabular-nums">
                        {roomFileMessages.length}
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                  </button>

                  {activeChat.type === 'square' && (
                    <button
                      type="button"
                      onClick={() => {
                        setRoomInfoOpen(false);
                        setMainTab('chats');
                        setChatFilter('square');
                        setActiveChat(null);
                      }}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                    >
                      <List className="h-5 w-5 shrink-0 text-[#374151]" />
                      <span className="flex-1 text-[14px] font-medium">トーク一覧</span>
                      {unreadByType.square > 0 && (
                        <span className="text-xs font-bold text-[#6B7280] tabular-nums">
                          {unreadByType.square > 99 ? '99+' : unreadByType.square}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setRoomInfoOpen(false);
                      void handleOpenSettings();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#F9FAFB] cursor-pointer"
                  >
                    <Settings className="h-5 w-5 shrink-0 text-[#374151]" />
                    <span className="flex-1 text-[14px] font-medium">設定</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                  </button>
                </div>
              ) : roomInfoSubView === 'members' ? (
                <div className="divide-y divide-[#F3F4F6]">
                  {loadingRoomInfo ? (
                    <div className="flex justify-center py-10">
                      <Loader2 className="h-5 w-5 animate-spin text-[#06C755]" />
                    </div>
                  ) : !roomInfo || roomInfo.members.length === 0 ? (
                    <p className="px-4 py-10 text-center text-xs text-[#9CA3AF]">
                      メンバー情報を取得できませんでした
                    </p>
                  ) : (
                    roomInfo.members.map((mem) => (
                      <button
                        key={mem.mid}
                        type="button"
                        onClick={() =>
                          void openProfileCard({
                            mid: mem.mid,
                            isSelf: Boolean(mem.isSelf && activeChat.type !== 'square'),
                            fallbackName: mem.displayName,
                            fallbackPictureUrl: mem.pictureUrl,
                            isSquareMember: activeChat.type === 'square',
                          })
                        }
                        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#F9FAFB] cursor-pointer"
                      >
                        <Avatar src={mem.pictureUrl} name={mem.displayName} size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold">{mem.displayName}</span>
                            {mem.role && (
                              <span className="rounded bg-[#E0F2FE] px-1.5 py-0.5 text-[10px] font-bold text-[#0369A1]">
                                {mem.role}
                              </span>
                            )}
                            {mem.isSelf && (
                              <span className="rounded bg-[#ECFDF3] px-1.5 py-0.5 text-[10px] font-bold text-[#06C755]">
                                自分
                              </span>
                            )}
                          </div>
                          {mem.statusMessage && (
                            <div className="truncate text-xs text-[#6B7280]">{mem.statusMessage}</div>
                          )}
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                      </button>
                    ))
                  )}
                </div>
              ) : roomInfoSubView === 'media' ? (
                roomMediaMessages.length === 0 ? (
                  <p className="px-4 py-12 text-center text-xs text-[#9CA3AF]">
                    写真や動画はありません
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-1 p-2">
                    {roomMediaMessages.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setLightboxMedia({
                            url: isSafeMediaUrl(m.downloadUrl) ? m.downloadUrl! : m.mediaUrl!,
                            downloadUrl: isSafeMediaUrl(m.downloadUrl) ? m.downloadUrl : undefined,
                            name: m.fileName || 'メディア',
                          })
                        }
                        className="aspect-square overflow-hidden rounded bg-[#F3F4F6] cursor-pointer"
                      >
                        <img
                          src={m.mediaUrl || m.downloadUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )
              ) : roomInfoSubView === 'links' ? (
                roomLinks.length === 0 ? (
                  <p className="px-4 py-12 text-center text-xs text-[#9CA3AF]">
                    共有されたリンクはありません
                  </p>
                ) : (
                  <div className="divide-y divide-[#F3F4F6]">
                    {roomLinks.map((lk) => (
                      <a
                        key={lk.url}
                        href={lk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block px-4 py-3 hover:bg-[#F9FAFB]"
                      >
                        <div className="break-all text-xs font-medium text-[#2563EB] underline">
                          {lk.url}
                        </div>
                        <div className="mt-1 text-[10px] text-[#9CA3AF]">
                          {lk.senderName} ・ {formatMessageTime(lk.createdTime)}
                        </div>
                      </a>
                    ))}
                  </div>
                )
              ) : roomInfoSubView === 'files' ? (
                roomFileMessages.length === 0 ? (
                  <p className="px-4 py-12 text-center text-xs text-[#9CA3AF]">
                    共有されたファイルはありません
                  </p>
                ) : (
                  <div className="divide-y divide-[#F3F4F6]">
                    {roomFileMessages.map((f) => (
                      <a
                        key={f.id}
                        href={f.downloadUrl}
                        download={f.fileName || 'file'}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-[#F9FAFB]"
                      >
                        <FileText className="h-5 w-5 shrink-0 text-[#6B7280]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{f.fileName || 'ファイル'}</div>
                          <div className="text-[11px] text-[#9CA3AF]">
                            {formatFileSize(f.fileSize)} ・ {formatMessageTime(f.createdTime)}
                          </div>
                        </div>
                        <Download className="h-4 w-4 shrink-0 text-[#6B7280]" />
                      </a>
                    ))}
                  </div>
                )
              ) : (
                <div className="p-4 text-center">
                  <p className="text-xs text-[#6B7280]">
                    このトークのノートをKeepメモで確認できます
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRoomInfoOpen(false);
                      handleOpenKeepMemo();
                    }}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#06C755] px-4 py-2 text-xs font-bold text-white hover:bg-[#05B34C] cursor-pointer"
                  >
                    <Bookmark className="h-4 w-4" />
                    Keepメモを開く
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* My Profile Card (IMG_0157) & Other User Profile Card */}
      {profileModal && profileDetail && (
        <div
          className="fixed inset-0 z-[55] flex items-center justify-center bg-black/75 sm:p-4"
          onClick={() => setProfileModal(null)}
        >
          <div
            className="relative flex h-full w-full flex-col overflow-hidden bg-[#1F2937] text-white sm:h-[620px] sm:max-w-[380px] sm:rounded-2xl sm:shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cover background */}
            {profileDetail.coverUrl ? (
              <img
                src={profileDetail.coverUrl}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
              />
            ) : (
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#334155] via-[#1F2937] to-[#111827]" />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/30 to-black/80" />

            {/* Top bar */}
            <div className="relative z-10 flex items-center justify-between px-4 py-4">
              <button
                type="button"
                onClick={() => setProfileModal(null)}
                aria-label="閉じる"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/45 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              {profileDetail.isSelf && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void openQrTicketModal(false)}
                    title="QRコード"
                    aria-label="QRコード"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/45 cursor-pointer"
                  >
                    <QrCode className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={openProfileEdit}
                    title="プロフィール編集"
                    aria-label="プロフィール編集"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/45 cursor-pointer"
                  >
                    <Settings className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Center profile identity */}
            <div className="relative z-10 mt-auto flex flex-col items-center px-6 pb-8 text-center">
              <div className="rounded-full ring-2 ring-white/40 shadow-xl">
                <Avatar src={profileDetail.pictureUrl} name={profileDetail.displayName} size={96} />
              </div>
              <div className="mt-4 flex items-center gap-2 text-2xl font-bold tracking-tight">
                <span>{profileDetail.displayName}</span>
                {loadingProfile && <Loader2 className="h-4 w-4 animate-spin text-white/70" />}
              </div>
              {profileDetail.birthday && (
                <div className="mt-1 text-xs font-medium text-white/85">
                  🎂 {profileDetail.birthday}
                </div>
              )}
              {profileDetail.isSquareMember && (
                <span className="mt-1.5 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                  オープンチャットメンバー
                </span>
              )}
              {profileDetail.statusMessage ? (
                <p className="mt-2 max-w-[280px] text-sm text-white/90 whitespace-pre-wrap">
                  {profileDetail.statusMessage}
                </p>
              ) : profileDetail.isSelf ? (
                <button
                  type="button"
                  onClick={openProfileEdit}
                  className="mt-2 text-xs text-white/70 underline hover:text-white cursor-pointer"
                >
                  ステータスメッセージを設定
                </button>
              ) : null}

              {/* Confirm block banner for other users */}
              {confirmProfileBlock && !profileDetail.isSelf && (
                <div className="mt-4 w-full rounded-xl bg-black/65 p-3 text-xs backdrop-blur">
                  <div className="font-bold">
                    {profileDetail.displayName} をブロックしますか？
                  </div>
                  <div className="mt-2 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmProfileBlock(false)}
                      className="rounded-lg bg-white/20 px-3 py-1 font-semibold hover:bg-white/30 cursor-pointer"
                    >
                      キャンセル
                    </button>
                    <button
                      type="button"
                      disabled={roomActionBusy}
                      onClick={() => void handleRoomAction(profileDetail.mid, 'block')}
                      className="rounded-lg bg-[#DC2626] px-3 py-1 font-bold hover:bg-[#B91C1C] cursor-pointer"
                    >
                      ブロック
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom action buttons */}
              <div className="mt-8 grid w-full max-w-[280px] grid-cols-2 gap-4">
                {profileDetail.isSelf ? (
                  <>
                    <button
                      type="button"
                      onClick={openProfileEdit}
                      className="flex flex-col items-center gap-1.5 text-xs font-medium text-white hover:opacity-80 cursor-pointer"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
                        <UserIcon className="h-5 w-5" />
                      </div>
                      <span>プロフィール編集</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenKeepMemo}
                      className="flex flex-col items-center gap-1.5 text-xs font-medium text-white hover:opacity-80 cursor-pointer"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
                        <Bookmark className="h-5 w-5" />
                      </div>
                      <span>Keepメモ</span>
                    </button>
                  </>
                ) : profileDetail.isSquareMember || !profileDetail.mid.startsWith('u') ? (
                  <button
                    type="button"
                    onClick={() => setProfileModal(null)}
                    className="col-span-2 flex flex-col items-center gap-1.5 text-xs font-medium text-white hover:opacity-80 cursor-pointer"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
                      <X className="h-5 w-5" />
                    </div>
                    <span>閉じる</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileModal(null);
                        setRoomInfoOpen(false);
                        setMainTab('chats');
                        setActiveChat({
                          mid: profileDetail.mid,
                          name: profileDetail.displayName,
                          type: 'direct',
                          pictureUrl: profileDetail.pictureUrl,
                        });
                      }}
                      className="flex flex-col items-center gap-1.5 text-xs font-medium text-white hover:opacity-80 cursor-pointer"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#06C755]">
                        <MessageCircle className="h-5 w-5" />
                      </div>
                      <span>トーク</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmProfileBlock(true)}
                      className="flex flex-col items-center gap-1.5 text-xs font-medium text-white hover:opacity-80 cursor-pointer"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
                        <Ban className="h-5 w-5" />
                      </div>
                      <span>ブロック</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Profile Edit Screen (IMG_0158) */}
      {profileEditOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 sm:p-4"
          onClick={() => setProfileEditOpen(false)}
        >
          <div
            className="flex h-full w-full flex-col overflow-hidden bg-white text-[#111827] sm:h-auto sm:max-h-[90vh] sm:max-w-md sm:rounded-2xl sm:shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-13 shrink-0 items-center justify-between border-b border-[#F3F4F6] px-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setProfileEditOpen(false)}
                  aria-label="戻る"
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F3F4F6] cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <span className="text-[16px] font-bold">プロフィール</span>
              </div>
              <button
                type="button"
                disabled={savingProfile}
                onClick={() => void handleSaveProfile()}
                className="flex items-center gap-1.5 rounded-lg bg-[#06C755] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#05B34C] disabled:opacity-60 cursor-pointer"
              >
                {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                保存
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-5">
              {/* Banner preview */}
              <div className="relative h-32 w-full overflow-hidden rounded-xl bg-[#1F2937]">
                {profileDetail?.coverUrl && (
                  <img
                    src={profileDetail.coverUrl}
                    alt=""
                    className="h-full w-full object-cover opacity-80"
                  />
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                  <div className="relative rounded-full ring-2 ring-white/70">
                    <Avatar src={profile.pictureUrl} name={editDisplayName || profile.displayName} size={68} />
                    <span className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#111827] shadow">
                      <Camera className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </div>

              {/* Editable Name */}
              <div className="border-b border-[#F3F4F6] pb-3">
                <label className="text-[11px] font-semibold text-[#6B7280]">名前</label>
                <input
                  type="text"
                  maxLength={40}
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="mt-1 w-full bg-transparent text-[15px] font-semibold text-[#111827] outline-none"
                />
              </div>

              {/* Editable Status message */}
              <div className="border-b border-[#F3F4F6] pb-3">
                <label className="text-[11px] font-semibold text-[#6B7280]">ステータスメッセージ</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={editStatusMessage}
                  onChange={(e) => setEditStatusMessage(e.target.value)}
                  placeholder="ステータスメッセージを入力"
                  className="mt-1 w-full resize-none bg-transparent text-[14px] text-[#111827] placeholder-[#9CA3AF] outline-none"
                />
              </div>

              {/* Read-only Phone */}
              <div className="border-b border-[#F3F4F6] pb-3">
                <div className="text-[11px] font-semibold text-[#6B7280]">電話番号</div>
                <div className="mt-1 text-[14px] text-[#9CA3AF]">
                  {profileDetail?.phone || '登録済み'}
                </div>
              </div>

              {/* LINE ID */}
              <div className="border-b border-[#F3F4F6] pb-3">
                <div className="text-[11px] font-semibold text-[#6B7280]">ID</div>
                {profileDetail?.userid ? (
                  <div className="mt-1 text-[14px] text-[#111827]">{profileDetail.userid}</div>
                ) : (
                  <div className="mt-1.5 flex gap-2">
                    <input
                      value={editUserId}
                      onChange={(e) => setEditUserId(e.target.value)}
                      placeholder="4〜20文字の英数字・.・_・-"
                      className="h-9 flex-1 rounded-lg border border-[#D1D5DB] px-2.5 text-xs outline-none focus:border-[#06C755]"
                    />
                    <button
                      type="button"
                      disabled={savingUserId || !editUserId.trim()}
                      onClick={() => void handleSaveUserId()}
                      className="h-9 rounded-lg bg-[#06C755] px-3 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                    >
                      設定
                    </button>
                  </div>
                )}
              </div>

              {/* QR Code Row */}
              <button
                type="button"
                onClick={() => void openQrTicketModal(false)}
                className="flex w-full items-center justify-between border-b border-[#F3F4F6] pb-3 text-left hover:opacity-75 cursor-pointer"
              >
                <span className="text-[14px] font-medium text-[#111827]">QRコード</span>
                <ChevronRight className="h-4 w-4 text-[#9CA3AF]" />
              </button>

              {/* Birthday Row */}
              {profileDetail?.birthday && (
                <div className="flex items-center justify-between pb-2">
                  <span className="text-[14px] font-medium text-[#111827]">誕生日</span>
                  <span className="text-[13px] text-[#6B7280]">{profileDetail.birthday}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Friend-Add QR Modal (IMG_0159) */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-end justify-center bg-black/65 sm:items-center sm:p-4"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-t-3xl bg-white p-6 text-center text-[#111827] shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                aria-label="閉じる"
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mx-auto mt-1 flex h-[220px] w-[220px] items-center justify-center rounded-xl border border-[#111827]/15 bg-white p-2">
              {loadingQr && !qrTicketData ? (
                <Loader2 className="h-7 w-7 animate-spin text-[#06C755]" />
              ) : qrTicketData?.qrDataUrl ? (
                <img
                  src={qrTicketData.qrDataUrl}
                  alt="友だち追加QRコード"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs text-[#9CA3AF]">取得できませんでした</span>
              )}
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#6B7280]">
              QRコードやリンクを使って、友だち追加しましょう。
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!qrTicketData?.ticketUrl}
                onClick={() => {
                  if (!qrTicketData?.ticketUrl) return;
                  void navigator.clipboard.writeText(qrTicketData.ticketUrl).then(
                    () => showToast('リンクをコピーしました'),
                    () => showToast('コピーに失敗しました'),
                  );
                }}
                className="flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111827] hover:opacity-70 disabled:opacity-40 cursor-pointer"
              >
                <Link2 className="h-5 w-5" />
                <span>リンクをコピー</span>
              </button>
              <button
                type="button"
                disabled={!qrTicketData?.ticketUrl}
                onClick={() => {
                  if (!qrTicketData?.ticketUrl) return;
                  if (navigator.share) {
                    void navigator.share({ url: qrTicketData.ticketUrl }).catch(() => {});
                  } else {
                    void navigator.clipboard.writeText(qrTicketData.ticketUrl).then(
                      () => showToast('リンクをコピーしました'),
                      () => {},
                    );
                  }
                }}
                className="flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111827] hover:opacity-70 disabled:opacity-40 cursor-pointer"
              >
                <Share2 className="h-5 w-5" />
                <span>シェア</span>
              </button>
              <a
                href={qrTicketData?.qrDataUrl || '#'}
                download="line-qr.png"
                onClick={(e) => {
                  if (!qrTicketData?.qrDataUrl) e.preventDefault();
                }}
                className={`flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111827] hover:opacity-70 ${
                  !qrTicketData?.qrDataUrl ? 'pointer-events-none opacity-40' : ''
                }`}
              >
                <Download className="h-5 w-5" />
                <span>保存</span>
              </a>
            </div>

            <button
              type="button"
              disabled={loadingQr}
              onClick={() => void openQrTicketModal(true)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] px-4 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingQr ? 'animate-spin' : ''}`} />
              更新
            </button>
          </div>
        </div>
      )}

      {/* Add Friend Modal */}
      {addFriendOpen && (
        <AddFriendModal
          sessionId={sessionId}
          onClose={() => setAddFriendOpen(false)}
          onAdded={() => void loadDirectory()}
          showToast={showToast}
        />
      )}

      {/* Group / OpenChat Modal */}
      {groupSquareOpen && (
        <GroupOrSquareModal
          sessionId={sessionId}
          friends={friends}
          myDisplayName={profile.displayName}
          onClose={() => setGroupSquareOpen(false)}
          onCreated={(mid, name, type) => {
            void loadDirectory();
            if (mid && name && type) {
              setActiveChat({ mid, name, type, pictureUrl: '' });
            }
          }}
          showToast={showToast}
        />
      )}

      {/* Talk Tools Modal */}
      {toolsOpen && activeChat && (
        <TalkToolsModal
          sessionId={sessionId}
          activeChatMid={activeChat.mid}
          friends={friends}
          onSendText={async (txt) => {
            await sendDirectText(txt);
          }}
          onMessageSent={(msg: ExtraMessage) => setMessages((prev) => [...prev, msg as LineMessage])}
          onClose={() => setToolsOpen(false)}
          showToast={showToast}
        />
      )}

      {/* Thread Reply Side Panel */}
      {threadParent && activeChat && (
        <ThreadPanel
          parent={threadParent}
          messages={messages}
          onSendReply={async (txt, relId) => {
            await sendDirectText(txt, relId);
          }}
          onClose={() => setThreadParent(null)}
        />
      )}

      {/* Room Extras Panel (Albums / Notes / Events / Group Admin) */}
      {roomExtrasMode && activeChat && (
        <RoomExtrasPanel
          mode={roomExtrasMode}
          sessionId={sessionId}
          roomMid={activeChat.mid}
          roomName={activeChat.name}
          roomType={activeChat.type}
          members={roomInfo?.members || []}
          friends={friends}
          onClose={() => setRoomExtrasMode(null)}
          onRenamed={(newName) => {
            setActiveChat((prev) => (prev ? { ...prev, name: newName } : prev));
            setChats((prev) => prev.map((c) => (c.mid === activeChat.mid ? { ...c, name: newName } : c)));
          }}
          onRefreshMembers={() => void openRoomInfoDrawer()}
          onPinAnnouncement={(txt) => void handlePinAnnouncement(txt)}
          showToast={showToast}
        />
      )}

      {/* Toast Feedback */}
      {toastText && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-[80] -translate-x-1/2 rounded-full bg-[#111827]/90 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toastText}
        </div>
      )}
    </div>
  );
}
