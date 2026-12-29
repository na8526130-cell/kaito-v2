import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Heart,
  Home,
  Link2,
  Loader2,
  MessageCircle,
  Play,
  Radio,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Check,
} from 'lucide-react';
import type { ActiveService } from '../App';

interface IgComment {
  id: string;
  author: string;
  authorId: string;
  text: string;
  timestamp: number | null;
  likeCount: number;
  parentId: string;
  replies: IgComment[];
}

function formatRelativeTime(ts: number | null): string {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (diffSec < 60) return `${diffSec}秒前`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}分前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}時間前`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}日前`;
  const d = new Date(ts * 1000);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

interface InstagramItem {
  id: string;
  platform?: string;
  url: string;
  title: string;
  channelName: string;
  duration?: string;
  thumbnail?: string;
  isLive?: boolean;
  watchedAt?: string;
}

interface StreamFormat {
  id: string;
  url: string;
  proxyUrl?: string;
  label: string;
  protocol: string;
  hasVideo: boolean;
  hasAudio: boolean;
}

interface ExtractedInstagramStream {
  sourceUrl: string;
  title: string;
  description?: string;
  channelName: string;
  views?: string;
  likes?: string;
  published?: string;
  duration?: string;
  thumbnail?: string;
  isLive?: boolean;
  hlsProxyUrl?: string;
  formats: StreamFormat[];
  extractorNote?: string;
}

type IgTab = 'home' | 'explore' | 'live' | 'saved' | 'history';

const EXPLORE_TOPICS: Array<{ id: string; label: string; query: string }> = [
  { id: 'all', label: 'すべて', query: '' },
  { id: 'popular', label: '人気', query: '人気 リール japan' },
  { id: 'food', label: 'グルメ', query: 'カフェ グルメ' },
  { id: 'travel', label: '旅行', query: '旅行 絶景' },
  { id: 'music', label: '音楽', query: '音楽 ダンス' },
  { id: 'pets', label: '動物', query: '猫 犬' },
  { id: 'fashion', label: 'ファッション', query: 'ファッション コーデ' },
];

const SAVED_KEY = 'kaito_ig_saved_v1';
const LIKES_KEY = 'kaito_ig_likes_v1';
const HISTORY_KEY = 'kaito_ig_history_v1';

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function sanitizeImageSrc(raw?: string): string {
  if (!raw) return '';
  if (raw.startsWith('/api/proxy/image?')) return raw;
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
  } catch {
    return '';
  }
  return '';
}

function isInstagramUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.toLowerCase().replace(/\.$/, '');
    return h === 'instagram.com' || h.endsWith('.instagram.com') || h === 'instagr.am';
  } catch {
    return false;
  }
}

function InstagramMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="kaito-ig-grad" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f58529" />
          <stop offset="50%" stopColor="#dd2a7b" />
          <stop offset="100%" stopColor="#8134af" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="6" stroke="url(#kaito-ig-grad)" strokeWidth="2.1" />
      <circle cx="12" cy="12" r="4.5" stroke="url(#kaito-ig-grad)" strokeWidth="2.1" />
      <circle cx="17.5" cy="6.5" r="1.25" fill="url(#kaito-ig-grad)" />
    </svg>
  );
}

interface ReelCardProps {
  item: InstagramItem;
  isLiked: boolean;
  isSaved: boolean;
  onOpen: (item: InstagramItem) => void;
  onToggleLike: (url: string) => void;
  onToggleSave: (item: InstagramItem) => void;
}

const ReelCard: React.FC<ReelCardProps> = ({
  item,
  isLiked,
  isSaved,
  onOpen,
  onToggleLike,
  onToggleSave,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = sanitizeImageSrc(item.thumbnail);

  return (
    <article className="group flex flex-col gap-2">
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="relative aspect-[9/14] w-full overflow-hidden rounded-xl bg-[#121212] border border-[#262626] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0095f6] cursor-pointer"
      >
        {src && !imgFailed ? (
          <img
            src={src}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#121212] px-4 text-center">
            <InstagramMark size={32} />
            <span className="line-clamp-3 text-xs text-[#a8a8a8]">{item.title}</span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm">
            <Play className="ml-0.5 h-5 w-5 fill-white text-white" />
          </span>
        </div>

        <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1">
          <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-white">
            {item.title}
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-white/80 tabular-nums">
            <span className="truncate">{item.channelName || 'Instagram'}</span>
            {(item.isLive || item.duration) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{item.isLive ? 'ライブ' : item.duration}</span>
              </>
            )}
          </div>
        </div>
      </button>

      <div className="flex items-center justify-between px-0.5">
        <span className="truncate text-xs text-[#a8a8a8]">{item.channelName || 'Instagram'}</span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label={isLiked ? 'いいねを解除' : 'いいね'}
            onClick={() => onToggleLike(item.url)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#a8a8a8] hover:bg-[#1a1a1a] hover:text-white transition-colors cursor-pointer"
          >
            <Heart className={`h-4 w-4 ${isLiked ? 'fill-[#ff3040] text-[#ff3040]' : ''}`} />
          </button>
          <button
            type="button"
            aria-label={isSaved ? '保存を解除' : '保存'}
            onClick={() => onToggleSave(item)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#a8a8a8] hover:bg-[#1a1a1a] hover:text-white transition-colors cursor-pointer"
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-white text-white' : ''}`} />
          </button>
        </div>
      </div>
    </article>
  );
};

interface InstagramAppProps {
  activeApp?: ActiveService;
  onSwitchApp?: (app: ActiveService) => void;
}

export default function InstagramApp({ activeApp = 'kaito-instagram', onSwitchApp }: InstagramAppProps) {
  const [tab, setTab] = useState<IgTab>('home');
  const [topicId, setTopicId] = useState<string>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [activeQuery, setActiveQuery] = useState<string>('');
  const [items, setItems] = useState<InstagramItem[]>([]);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');
  const [error, setError] = useState<string>('');

  const [saved, setSaved] = useState<InstagramItem[]>(() => readJsonArray<InstagramItem>(SAVED_KEY));
  const [likes, setLikes] = useState<string[]>(() => readJsonArray<string>(LIKES_KEY));
  const [history, setHistory] = useState<InstagramItem[]>(() => readJsonArray<InstagramItem>(HISTORY_KEY));

  // Modal Player state
  const [activeItem, setActiveItem] = useState<InstagramItem | null>(null);
  const [stream, setStream] = useState<ExtractedInstagramStream | null>(null);
  const [streamLoading, setStreamLoading] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string>('');
  const [selectedFormatIdx, setSelectedFormatIdx] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [panelTab, setPanelTab] = useState<'info' | 'comments'>('info');
  const [comments, setComments] = useState<IgComment[]>([]);
  const [commentTotal, setCommentTotal] = useState<number>(0);
  const [commentNote, setCommentNote] = useState<string>('');
  const [commentsLoading, setCommentsLoading] = useState<boolean>(false);
  const [commentsError, setCommentsError] = useState<string>('');
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const savedSet = useMemo(() => new Set(saved.map((s) => s.url)), [saved]);
  const likesSet = useMemo(() => new Set(likes), [likes]);

  const fetchFeed = useCallback(
    async (opts: { q?: string; live?: boolean; nextPage?: number; append?: boolean }) => {
      const nextPage = opts.nextPage || 1;
      if (opts.append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError('');
        setNote('');
      }
      try {
        const qs = new URLSearchParams({
          platform: 'instagram',
          limit: '20',
          page: String(nextPage),
        });
        if (opts.live) qs.set('live', '1');
        if (opts.q && opts.q.trim()) qs.set('q', opts.q.trim());

        const res = await fetch(`/api/search?${qs.toString()}`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        const incoming: InstagramItem[] = Array.isArray(data?.items) ? data.items : [];
        const igMeta = Array.isArray(data?.meta)
          ? data.meta.find((m: { platform?: string; note?: string }) => m.platform === 'instagram')
          : null;

        setItems((prev) => {
          if (!opts.append) return incoming;
          const seen = new Set(prev.map((x) => x.url));
          return [...prev, ...incoming.filter((x) => x?.url && !seen.has(x.url))];
        });
        setPage(nextPage);
        setHasMore(Boolean(data?.hasMore));
        setNote(typeof igMeta?.note === 'string' ? igMeta.note : '');
      } catch {
        setError('Instagramのフィードを取得できませんでした。再読み込みをお試しください。');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    if (tab === 'saved' || tab === 'history') return;
    if (tab === 'live') {
      fetchFeed({ live: true, nextPage: 1, append: false });
      return;
    }
    const topic = EXPLORE_TOPICS.find((t) => t.id === topicId);
    const query = activeQuery || (tab === 'explore' ? topic?.query || '' : '');
    fetchFeed({ q: query, nextPage: 1, append: false });
  }, [tab, topicId, activeQuery, fetchFeed]);

  const recordHistory = useCallback((item: InstagramItem) => {
    setHistory((prev) => {
      const next = [{ ...item, watchedAt: new Date().toISOString() }, ...prev.filter((x) => x.url !== item.url)].slice(0, 80);
      writeJson(HISTORY_KEY, next);
      return next;
    });
  }, []);

  const toggleLike = useCallback((url: string) => {
    setLikes((prev) => {
      const next = prev.includes(url) ? prev.filter((u) => u !== url) : [url, ...prev];
      writeJson(LIKES_KEY, next);
      return next;
    });
  }, []);

  const toggleSave = useCallback((item: InstagramItem) => {
    setSaved((prev) => {
      const exists = prev.some((s) => s.url === item.url);
      const next = exists ? prev.filter((s) => s.url !== item.url) : [item, ...prev].slice(0, 120);
      writeJson(SAVED_KEY, next);
      return next;
    });
  }, []);

  const destroyHls = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
  }, []);

  const fetchComments = useCallback(async (url: string, refresh = false) => {
    setCommentsLoading(true);
    setCommentsError('');
    setCommentNote('');
    try {
      const qs = new URLSearchParams({ url });
      if (refresh) qs.set('refresh', '1');
      const res = await fetch(`/api/instagram/comments?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'コメントを取得できませんでした。');
      }
      setComments(Array.isArray(data.comments) ? data.comments : []);
      setCommentTotal(typeof data.totalCount === 'number' ? data.totalCount : 0);
      setCommentNote(typeof data.note === 'string' ? data.note : '');
    } catch (err) {
      setCommentsError(err instanceof Error ? err.message : 'コメント取得に失敗しました。');
    } finally {
      setCommentsLoading(false);
    }
  }, []);

  const openReel = useCallback(
    async (item: InstagramItem) => {
      setActiveItem(item);
      setStream(null);
      setStreamError('');
      setSelectedFormatIdx(0);
      setStreamLoading(true);
      setPanelTab('info');
      setComments([]);
      setCommentTotal(0);
      setCommentNote('');
      setCommentsError('');
      setExpandedReplies({});
      recordHistory(item);
      void fetchComments(item.url);

      try {
        const res = await fetch('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: item.url }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || '動画の抽出に失敗しました。');
        }
        setStream(data as ExtractedInstagramStream);
      } catch (err) {
        setStreamError(
          err instanceof Error ? err.message : 'ストリームを読み込めませんでした。'
        );
      } finally {
        setStreamLoading(false);
      }
    },
    [fetchComments, recordHistory]
  );

  const closeModal = useCallback(() => {
    destroyHls();
    setActiveItem(null);
    setStream(null);
    setStreamError('');
    setComments([]);
  }, [destroyHls]);

  const playableFormats = useMemo(() => {
    if (!stream) return [];
    const list = Array.isArray(stream.formats) ? stream.formats : [];
    const withProxy = list.filter((f) => Boolean(f?.proxyUrl));
    return withProxy.length > 0 ? withProxy : list;
  }, [stream]);

  const currentPlaybackUrl = useMemo(() => {
    if (!stream) return '';
    const chosen = playableFormats[selectedFormatIdx];
    if (chosen?.proxyUrl) return chosen.proxyUrl;
    if (stream.hlsProxyUrl) return stream.hlsProxyUrl;
    return '';
  }, [stream, playableFormats, selectedFormatIdx]);

  useEffect(() => {
    const video = videoRef.current;
    destroyHls();
    if (!video || !currentPlaybackUrl) return;

    const isHls =
      currentPlaybackUrl.includes('/api/proxy/hls') ||
      currentPlaybackUrl.toLowerCase().includes('.m3u8');

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(currentPlaybackUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (data.fatal) {
          setStreamError('HLS再生に失敗しました。別の画質をお試しください。');
          hls.destroy();
          hlsRef.current = null;
        }
      });
    } else {
      video.src = currentPlaybackUrl;
      video.play().catch(() => {});
    }

    return () => {
      destroyHls();
    };
  }, [currentPlaybackUrl, destroyHls]);

  const listSource = useMemo(() => {
    if (tab === 'saved') return saved;
    if (tab === 'history') return history;
    return items;
  }, [tab, saved, history, items]);

  const activeIndex = useMemo(() => {
    if (!activeItem) return -1;
    return listSource.findIndex((x) => x.url === activeItem.url);
  }, [listSource, activeItem]);

  const stepReel = useCallback(
    (delta: number) => {
      if (activeIndex < 0 || listSource.length < 2) return;
      const nextIdx = (activeIndex + delta + listSource.length) % listSource.length;
      openReel(listSource[nextIdx]);
    },
    [activeIndex, listSource, openReel]
  );

  useEffect(() => {
    if (!activeItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
      else if (e.key === 'ArrowRight') stepReel(1);
      else if (e.key === 'ArrowLeft') stepReel(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeItem, closeModal, stepReel]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchInput.trim();
    if (!raw) {
      setActiveQuery('');
      setTab('home');
      return;
    }
    if (isInstagramUrl(raw)) {
      openReel({
        id: `direct-${Date.now()}`,
        url: raw,
        title: raw,
        channelName: 'Instagram',
        isLive: /\/live(\/|$)/i.test(raw),
      });
      return;
    }
    setTopicId('all');
    setActiveQuery(raw);
    setTab('explore');
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const navItems: Array<{ id: IgTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'ホーム', icon: <Home className="h-5 w-5" /> },
    { id: 'explore', label: '発見', icon: <Compass className="h-5 w-5" /> },
    { id: 'live', label: 'ライブ', icon: <Radio className="h-5 w-5" /> },
    { id: 'saved', label: '保存済み', icon: <Bookmark className="h-5 w-5" /> },
    { id: 'history', label: '履歴', icon: <Clock className="h-5 w-5" /> },
  ];

  const selectService = (value: string) => {
    if (onSwitchApp) onSwitchApp(value as ActiveService);
  };

  return (
    <div className="min-h-screen bg-black text-[#f5f5f5] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-[240px] md:flex-col md:fixed md:inset-y-0 md:left-0 bg-black border-r border-[#262626] px-4 py-6 z-30">
        <div className="flex flex-col gap-4 px-2 mb-6">
          <button
            type="button"
            onClick={() => {
              setActiveQuery('');
              setSearchInput('');
              setTopicId('all');
              setTab('home');
            }}
            className="flex items-center gap-2.5 text-left text-[20px] font-bold tracking-tight text-white cursor-pointer"
          >
            <InstagramMark size={26} />
            <span className="whitespace-nowrap">Instagram</span>
          </button>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {navItems.map((n) => {
            const active = tab === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (n.id === 'home') {
                    setActiveQuery('');
                    setTopicId('all');
                  }
                  setTab(n.id);
                }}
                className={`flex h-11 items-center gap-3.5 rounded-lg px-3 text-[15px] whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#121212] font-bold text-white'
                    : 'font-normal text-[#d4d4d4] hover:bg-[#121212] hover:text-white'
                }`}
              >
                {n.icon}
                <span>{n.label}</span>
              </button>
            );
          })}
        </nav>

        <p className="px-2 pt-4 text-[11px] leading-relaxed text-[#737373]">
          保存・いいね・視聴履歴はこのブラウザ内に保存されます
        </p>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#262626] bg-black/95 px-4 backdrop-blur-md md:hidden">
        <button
          type="button"
          onClick={() => {
            setActiveQuery('');
            setSearchInput('');
            setTopicId('all');
            setTab('home');
          }}
          className="flex items-center gap-2 text-[17px] font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <InstagramMark size={22} />
          <span>Instagram</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-[240px] pb-20 md:pb-12">
        <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8 space-y-6">
          {/* Search & Direct URL Bar */}
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="キーワード、ユーザー名、またはリール・ライブURLを入力"
                aria-label="Instagramを検索またはURLを開く"
                className="h-11 w-full rounded-xl border border-[#262626] bg-[#121212] pl-10 pr-10 text-sm text-[#f5f5f5] placeholder:text-[#737373] outline-none focus:border-[#0095f6] transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="クリア"
                  onClick={() => {
                    setSearchInput('');
                    setActiveQuery('');
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-[#a8a8a8] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-11 px-4 rounded-xl bg-[#0095f6] hover:bg-[#1877f2] text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              {isInstagramUrl(searchInput) ? (
                <>
                  <Link2 className="h-4 w-4" />
                  <span>開く</span>
                </>
              ) : (
                <span>検索</span>
              )}
            </button>
          </form>

          {/* Topic Filter Bar (Home & Explore) */}
          {(tab === 'home' || tab === 'explore') && (
            <div className="flex items-center justify-between gap-3 border-b border-[#262626] pb-3.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {EXPLORE_TOPICS.map((t) => {
                  const active = !activeQuery && topicId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setActiveQuery('');
                        setTopicId(t.id);
                        setTab(t.id === 'all' ? 'home' : 'explore');
                      }}
                      className={`h-9 px-3.5 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#f5f5f5] text-black'
                          : 'bg-[#121212] text-[#d4d4d4] hover:bg-[#262626] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => fetchFeed({ q: activeQuery || EXPLORE_TOPICS.find((x) => x.id === topicId)?.query, nextPage: 1, append: false })}
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262626] bg-[#121212] px-3 text-xs font-medium text-[#d4d4d4] hover:bg-[#1a1a1a] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>更新</span>
              </button>
            </div>
          )}

          {/* Heading row for Saved / History / Live */}
          {(tab === 'saved' || tab === 'history' || tab === 'live' || activeQuery) && (
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-lg font-bold text-white tracking-tight">
                {tab === 'saved'
                  ? '保存済み'
                  : tab === 'history'
                    ? '視聴履歴'
                    : tab === 'live'
                      ? '公開ライブ'
                      : `「${activeQuery}」の検索結果`}
              </h1>
              {tab === 'saved' && saved.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSaved([]);
                    writeJson(SAVED_KEY, []);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262626] px-3 text-xs text-[#a8a8a8] hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>すべて削除</span>
                </button>
              )}
              {tab === 'history' && history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setHistory([]);
                    writeJson(HISTORY_KEY, []);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262626] px-3 text-xs text-[#a8a8a8] hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>履歴を削除</span>
                </button>
              )}
              {tab === 'live' && (
                <button
                  type="button"
                  onClick={() => fetchFeed({ live: true, nextPage: 1, append: false })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262626] bg-[#121212] px-3 text-xs font-medium text-[#d4d4d4] hover:text-white cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>再検索</span>
                </button>
              )}
            </div>
          )}

          {/* Content Area */}
          {tab === 'saved' || tab === 'history' ? (
            listSource.length === 0 ? (
              <div className="rounded-xl border border-[#262626] bg-[#121212] px-6 py-16 text-center space-y-2">
                <p className="text-sm font-medium text-[#f5f5f5]">
                  {tab === 'saved' ? '保存したリールはありません' : '視聴履歴はまだありません'}
                </p>
                <p className="text-xs text-[#a8a8a8]">
                  {tab === 'saved'
                    ? '気になるリールの保存アイコンを押すとここに表示されます。'
                    : '再生したリールやライブ配信がここに記録されます。'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {listSource.map((item) => (
                  <ReelCard
                    key={`${tab}-${item.url}`}
                    item={item}
                    isLiked={likesSet.has(item.url)}
                    isSaved={savedSet.has(item.url)}
                    onOpen={openReel}
                    onToggleLike={toggleLike}
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>
            )
          ) : loading ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="aspect-[9/14] w-full rounded-xl bg-[#121212] animate-pulse" />
                  <div className="h-3 w-2/3 rounded bg-[#121212] animate-pulse" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="rounded-xl border border-[#262626] bg-[#121212] px-6 py-16 text-center space-y-4">
              <p className="text-sm text-[#f5f5f5]">{error}</p>
              <button
                type="button"
                onClick={() =>
                  fetchFeed({
                    q: activeQuery || EXPLORE_TOPICS.find((x) => x.id === topicId)?.query,
                    live: tab === 'live',
                    nextPage: 1,
                    append: false,
                  })
                }
                className="h-10 rounded-lg bg-[#0095f6] px-5 text-xs font-semibold text-white hover:bg-[#1877f2] cursor-pointer"
              >
                再読み込み
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-[#262626] bg-[#121212] px-6 py-16 text-center space-y-2">
              <p className="text-sm font-medium text-[#f5f5f5]">
                {note || '表示できるリールが見つかりませんでした。'}
              </p>
              <p className="text-xs text-[#a8a8a8]">
                別のキーワードで検索するか、上の検索バーにInstagramのURLを直接貼り付けて開けます。
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {items.map((item) => (
                  <ReelCard
                    key={item.url}
                    item={item}
                    isLiked={likesSet.has(item.url)}
                    isSaved={savedSet.has(item.url)}
                    onOpen={openReel}
                    onToggleLike={toggleLike}
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>

              {hasMore && tab !== 'live' && (
                <div className="text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() =>
                      fetchFeed({
                        q: activeQuery || EXPLORE_TOPICS.find((x) => x.id === topicId)?.query,
                        nextPage: page + 1,
                        append: true,
                      })
                    }
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#262626] bg-[#121212] px-7 text-sm font-medium text-[#f5f5f5] hover:bg-[#1a1a1a] disabled:opacity-60 cursor-pointer"
                  >
                    {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>さらに読み込む</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="ナビゲーション"
        className="fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 h-15 border-t border-[#262626] bg-black/95 backdrop-blur-md md:hidden"
      >
        {navItems.map((n) => {
          const active = tab === n.id;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                if (n.id === 'home') {
                  setActiveQuery('');
                  setTopicId('all');
                }
                setTab(n.id);
              }}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] cursor-pointer ${
                active ? 'text-white' : 'text-[#737373]'
              }`}
            >
              {n.icon}
              <span className="text-[10px] font-medium whitespace-nowrap">{n.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Reel / Video Modal Player */}
      {activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-0 sm:p-6 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            className="relative flex h-full w-full max-w-[980px] flex-col overflow-hidden bg-[#121212] sm:h-[86vh] sm:flex-row sm:rounded-2xl sm:border sm:border-[#262626]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="閉じる"
              onClick={closeModal}
              className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Video Stage */}
            <div className="relative flex flex-1 min-h-[300px] items-center justify-center bg-black">
              {streamLoading ? (
                <div className="flex flex-col items-center gap-3 text-center px-6">
                  <Loader2 className="h-7 w-7 animate-spin text-[#0095f6]" />
                  <p className="text-sm text-[#d4d4d4]">ストリームを読み込んでいます…</p>
                </div>
              ) : streamError ? (
                <div className="flex max-w-sm flex-col items-center gap-4 px-6 text-center">
                  <InstagramMark size={36} />
                  <p className="text-sm leading-relaxed text-[#f5f5f5]">{streamError}</p>
                  <button
                    type="button"
                    onClick={() => openReel(activeItem)}
                    className="h-10 rounded-lg bg-[#0095f6] px-5 text-xs font-semibold text-white hover:bg-[#1877f2] cursor-pointer"
                  >
                    再試行
                  </button>
                </div>
              ) : currentPlaybackUrl ? (
                <>
                  <video
                    ref={videoRef}
                    controls
                    playsInline
                    muted={muted}
                    poster={sanitizeImageSrc(stream?.thumbnail || activeItem.thumbnail) || undefined}
                    className="h-full w-full max-h-full object-contain bg-black"
                  />
                  <button
                    type="button"
                    aria-label={muted ? 'ミュート解除' : 'ミュート'}
                    onClick={() => setMuted((m) => !m)}
                    className="absolute left-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black cursor-pointer"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                </>
              ) : (
                <p className="text-sm text-[#a8a8a8] px-6 text-center">
                  再生可能な動画ストリームが見つかりませんでした。
                </p>
              )}

              {listSource.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="前のリール"
                    onClick={() => stepReel(-1)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="次のリール"
                    onClick={() => stepReel(1)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {/* Info & Comments Panel */}
            <aside className="flex w-full shrink-0 flex-col border-t border-[#262626] bg-[#121212] sm:w-[340px] sm:border-l sm:border-t-0 max-h-[45vh] sm:max-h-full">
              {/* Tabs */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#262626] px-4 pt-3 pb-2 pr-12">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPanelTab('info')}
                    className={`h-8 rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                      panelTab === 'info' ? 'bg-white text-black' : 'text-[#a8a8a8] hover:text-white'
                    }`}
                  >
                    詳細
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanelTab('comments')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold cursor-pointer tabular-nums ${
                      panelTab === 'comments' ? 'bg-white text-black' : 'text-[#a8a8a8] hover:text-white'
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    コメント{commentTotal > 0 ? ` (${commentTotal})` : ''}
                  </button>
                </div>
                {panelTab === 'comments' && (
                  <button
                    type="button"
                    aria-label="コメントを更新"
                    disabled={commentsLoading}
                    onClick={() => void fetchComments(activeItem.url, true)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#a8a8a8] hover:bg-[#1a1a1a] hover:text-white cursor-pointer disabled:opacity-40"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${commentsLoading ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {panelTab === 'info' ? (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black border border-[#262626]">
                        <InstagramMark size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {stream?.channelName || activeItem.channelName || 'Instagram'}
                        </p>
                        <p className="text-[11px] text-[#a8a8a8] tabular-nums">
                          {[
                            stream?.isLive || activeItem.isLive ? 'ライブ' : null,
                            stream?.views || null,
                            stream?.published || activeItem.duration || null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Instagram'}
                        </p>
                      </div>
                    </div>

                    <h2 className="text-sm font-semibold leading-relaxed text-[#f5f5f5]">
                      {stream?.title || activeItem.title}
                    </h2>

                    {stream?.description && (
                      <p className="whitespace-pre-line text-xs leading-relaxed text-[#a8a8a8] max-h-40 overflow-y-auto">
                        {stream.description}
                      </p>
                    )}

                    {playableFormats.length > 1 && (
                      <div className="space-y-1.5 pt-2 border-t border-[#262626]">
                        <label htmlFor="ig-quality-select" className="text-xs text-[#a8a8a8]">
                          画質
                        </label>
                        <select
                          id="ig-quality-select"
                          value={selectedFormatIdx}
                          onChange={(e) => setSelectedFormatIdx(Number(e.target.value))}
                          className="h-9 w-full rounded-lg border border-[#262626] bg-black px-2.5 text-xs text-white outline-none cursor-pointer"
                        >
                          {playableFormats.map((f, idx) => (
                            <option key={`${f.id}-${idx}`} value={idx} className="bg-black">
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                ) : commentsLoading ? (
                  <div className="flex flex-col items-center justify-center gap-2 py-10 text-xs text-[#a8a8a8]">
                    <Loader2 className="h-5 w-5 animate-spin text-[#0095f6]" />
                    コメントを取得中…
                  </div>
                ) : commentsError ? (
                  <div className="space-y-3 py-6 text-center">
                    <p className="text-xs leading-relaxed text-[#f5f5f5]">{commentsError}</p>
                    <button
                      type="button"
                      onClick={() => void fetchComments(activeItem.url, true)}
                      className="h-8 rounded-lg bg-[#0095f6] px-3.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      再取得
                    </button>
                  </div>
                ) : comments.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#a8a8a8]">
                    {commentNote || 'コメントはありません。'}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {commentNote && (
                      <p className="rounded-lg border border-[#262626] bg-black/50 px-3 py-2 text-[11px] leading-relaxed text-[#a8a8a8]">
                        {commentNote}
                      </p>
                    )}
                    {comments.map((c) => {
                      const hasReplies = c.replies && c.replies.length > 0;
                      const expanded = Boolean(expandedReplies[c.id]);
                      return (
                        <div key={c.id} className="space-y-2">
                          <div className="flex items-start gap-2.5">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#262626] text-[11px] font-bold text-white uppercase">
                              {c.author.slice(0, 1)}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-baseline gap-1.5 text-xs">
                                <span className="font-semibold text-white">{c.author}</span>
                                {c.timestamp && (
                                  <span className="text-[11px] text-[#737373] tabular-nums">
                                    {formatRelativeTime(c.timestamp)}
                                  </span>
                                )}
                              </div>
                              <p className="whitespace-pre-line break-words text-xs leading-relaxed text-[#e5e5e5]">
                                {c.text}
                              </p>
                              <div className="flex items-center gap-3 text-[11px] text-[#737373] tabular-nums">
                                {c.likeCount > 0 && <span>いいね {c.likeCount}</span>}
                                {hasReplies && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedReplies((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                                    }
                                    className="font-semibold text-[#a8a8a8] hover:text-white cursor-pointer"
                                  >
                                    {expanded ? '返信を非表示' : `返信を表示 (${c.replies.length})`}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {hasReplies && expanded && (
                            <div className="ml-9 space-y-2.5 border-l border-[#262626] pl-3">
                              {c.replies.map((rep) => (
                                <div key={rep.id} className="flex items-start gap-2">
                                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1e1e1e] text-[10px] font-bold text-white uppercase">
                                    {rep.author.slice(0, 1)}
                                  </div>
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex flex-wrap items-baseline gap-1.5 text-[11px]">
                                      <span className="font-semibold text-white">{rep.author}</span>
                                      {rep.timestamp && (
                                        <span className="text-[10px] text-[#737373] tabular-nums">
                                          {formatRelativeTime(rep.timestamp)}
                                        </span>
                                      )}
                                    </div>
                                    <p className="whitespace-pre-line break-words text-xs leading-relaxed text-[#d4d4d4]">
                                      {rep.text}
                                    </p>
                                    {rep.likeCount > 0 && (
                                      <div className="text-[10px] text-[#737373] tabular-nums">
                                        いいね {rep.likeCount}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center justify-between border-t border-[#262626] px-4 py-3">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={likesSet.has(activeItem.url) ? 'いいねを解除' : 'いいね'}
                    onClick={() => toggleLike(activeItem.url)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#d4d4d4] hover:bg-[#1a1a1a] hover:text-white cursor-pointer"
                  >
                    <Heart
                      className={`h-5 w-5 ${
                        likesSet.has(activeItem.url) ? 'fill-[#ff3040] text-[#ff3040]' : ''
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    aria-label={savedSet.has(activeItem.url) ? '保存を解除' : '保存'}
                    onClick={() => toggleSave(activeItem)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#d4d4d4] hover:bg-[#1a1a1a] hover:text-white cursor-pointer"
                  >
                    <Bookmark
                      className={`h-5 w-5 ${
                        savedSet.has(activeItem.url) ? 'fill-white text-white' : ''
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    aria-label="URLをコピー"
                    onClick={() => handleCopyUrl(activeItem.url)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#d4d4d4] hover:bg-[#1a1a1a] hover:text-white cursor-pointer"
                  >
                    {copied ? (
                      <Check className="h-5 w-5 text-[#0095f6]" />
                    ) : (
                      <Share2 className="h-5 w-5" />
                    )}
                  </button>
                </div>

                {stream?.likes && (
                  <span className="text-xs text-[#a8a8a8] tabular-nums">
                    いいね {stream.likes}
                  </span>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
