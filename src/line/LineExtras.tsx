import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Camera,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  LogOut,
  MapPin,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  Shield,
  Shuffle,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Vote,
  X,
} from 'lucide-react';

export interface ExtraFriend {
  mid: string;
  displayName: string;
  statusMessage: string;
  pictureUrl: string;
}

export interface ExtraChat {
  mid: string;
  name: string;
  type: 'group' | 'direct' | 'square';
  memberCount?: number;
  lastMessage: string;
  lastTime: number;
  unreadCount: number;
  pictureUrl: string;
}

export interface ExtraMessage {
  id: string;
  from: string;
  senderName?: string;
  senderPictureUrl?: string;
  text: string;
  contentType: string;
  kind?: string;
  createdTime: number;
  isMyMessage: boolean;
  relatedMessageId?: string;
}

export interface ExtraRoomMember {
  mid: string;
  displayName: string;
  pictureUrl: string;
  statusMessage?: string;
  isSelf?: boolean;
  role?: string;
}

export interface LinePrefs {
  autoRefresh: boolean;
  soundEnabled: boolean;
  desktopNotify: boolean;
  fontSize: 'sm' | 'md' | 'lg';
  wallpaper: string;
  wallpaperImage: string;
  pinnedChats: string[];
  hiddenChats: string[];
  favoriteFriends: string[];
  nicknames: Record<string, string>;
  pinnedAnnouncements: Record<string, string>;
}

export const DEFAULT_LINE_PREFS: LinePrefs = {
  autoRefresh: true,
  soundEnabled: true,
  desktopNotify: false,
  fontSize: 'md',
  wallpaper: 'classic',
  wallpaperImage: '',
  pinnedChats: [],
  hiddenChats: [],
  favoriteFriends: [],
  nicknames: {},
  pinnedAnnouncements: {},
};

export const CHAT_WALLPAPER_PRESETS: Array<{ id: string; label: string; bgClass: string; swatchClass: string }> = [
  { id: 'classic', label: 'クラシック', bgClass: 'bg-[#8FAAC7]', swatchClass: 'bg-[#8FAAC7]' },
  { id: 'mint', label: 'ミント', bgClass: 'bg-[#C7E6D5]', swatchClass: 'bg-[#C7E6D5]' },
  { id: 'sakura', label: 'さくら', bgClass: 'bg-[#F2D5DF]', swatchClass: 'bg-[#F2D5DF]' },
  { id: 'sand', label: 'サンド', bgClass: 'bg-[#E8DFCE]', swatchClass: 'bg-[#E8DFCE]' },
  { id: 'slate', label: 'ダーク', bgClass: 'bg-[#1F2937]', swatchClass: 'bg-[#1F2937]' },
  { id: 'lavender', label: 'ラベンダー', bgClass: 'bg-[#D6D3EC]', swatchClass: 'bg-[#D6D3EC]' },
];

export function playChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 450);
  } catch {
    // ignore autoplay restriction
  }
}

export function showDesktopNotification(title: string, body: string): void {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const n = new Notification(title, { body });
    window.setTimeout(() => n.close(), 4500);
  } catch {
    // ignore
  }
}

function SmallAvatar({ src, name, size = 36 }: { src?: string; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const initial = (name || '?').slice(0, 1);
  const sizeClass = size >= 44 ? 'h-11 w-11' : size >= 40 ? 'h-10 w-10' : 'h-9 w-9';
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full object-cover bg-[#E5E7EB]`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-[#CBD5E1] text-xs font-bold text-[#334155]`}
    >
      {initial}
    </div>
  );
}

// -----------------------------------------------------------------------------
// 1. Emoji Picker & Sticker Keyword Suggestion
// -----------------------------------------------------------------------------
const EMOJI_GROUPS: Array<{ id: string; label: string; emojis: string[] }> = [
  {
    id: 'smile',
    label: '顔',
    emojis: ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '😉', '😊', '🥰', '😍', '🤩', '😘', '😋', '😜', '🤪', '🤗', '🤔', '🫡', '😴', '😮', '😱', '😭', '😤', '😡', '🥳'],
  },
  {
    id: 'hand',
    label: '手',
    emojis: ['👍', '👎', '👏', '🙌', '🙏', '🤝', '✌️', '🤞', '👌', '💪', '👋', '🫡', '🫶', '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '💔', '✨', '🔥', '💯'],
  },
  {
    id: 'life',
    label: '生活',
    emojis: ['🎉', '🎊', '🎂', '🎁', '☕', '🍵', '🍜', '🍣', '🍕', '🍔', '🍰', '🍺', '🍻', '🎵', '🎮', '⚽', '🏆', '📷', '📱', '💻', '📅', '📌', '📍', '🚀'],
  },
  {
    id: 'nature',
    label: '自然',
    emojis: ['☀️', '⛅', '🌧️', '❄️', '🌈', '🌸', '🌻', '🍀', '🌙', '⭐', '🐶', '🐱', '🐰', '🐻', '🐼', '🦊', '🐧', '🐥', '🐸', '🦋', '🌊', '⛰️', '🏖️', '🌆'],
  },
];

export function EmojiPickerPopover({
  onInsertEmoji,
  onClose,
}: {
  onInsertEmoji: (emoji: string) => void;
  onClose: () => void;
}) {
  const [groupId, setGroupId] = useState('smile');
  const active = EMOJI_GROUPS.find((g) => g.id === groupId) || EMOJI_GROUPS[0];

  return (
    <div className="border-t border-[#E5E7EB] bg-white px-3 py-2">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {EMOJI_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroupId(g.id)}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                groupId === g.id ? 'bg-[#ECFDF3] text-[#06C755]' : 'text-[#6B7280] hover:bg-[#F3F4F6]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="絵文字を閉じる"
          className="rounded-md p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid max-h-[148px] grid-cols-8 gap-1 overflow-y-auto sm:grid-cols-12">
        {active.emojis.map((em) => (
          <button
            key={em}
            type="button"
            onClick={() => onInsertEmoji(em)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-lg hover:bg-[#F3F4F6] cursor-pointer"
          >
            {em}
          </button>
        ))}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Add Friend Modal (ID / Phone / QR Scan / Recommendations)
// -----------------------------------------------------------------------------
export function AddFriendModal({
  sessionId,
  onClose,
  onAdded,
  showToast,
}: {
  sessionId: string;
  onClose: () => void;
  onAdded: () => void;
  showToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'id' | 'phone' | 'qr' | 'reco'>('id');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [foundUser, setFoundUser] = useState<ExtraFriend | null>(null);
  const [searchDone, setSearchDone] = useState(false);
  const [addingMid, setAddingMid] = useState('');
  const [recos, setRecos] = useState<ExtraFriend[]>([]);
  const [loadingReco, setLoadingReco] = useState(false);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const loadRecommendations = useCallback(async () => {
    setLoadingReco(true);
    try {
      const res = await fetch('/api/line/friends/recommendations', {
        headers: { 'x-line-session': sessionId },
      });
      const data = (await res.json()) as { users?: ExtraFriend[] };
      setRecos(Array.isArray(data.users) ? data.users : []);
    } catch {
      setRecos([]);
    } finally {
      setLoadingReco(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (tab === 'reco' && recos.length === 0) {
      void loadRecommendations();
    }
    if (tab !== 'qr') stopCamera();
  }, [tab, recos.length, loadRecommendations, stopCamera]);

  const runSearch = async (typeOverride?: 'id' | 'phone' | 'ticket', qOverride?: string) => {
    const type = typeOverride || (tab === 'qr' ? 'ticket' : tab === 'phone' ? 'phone' : 'id');
    const q = (qOverride ?? query).trim();
    if (!q) return;
    setSearching(true);
    setSearchDone(false);
    setFoundUser(null);
    try {
      const res = await fetch(`/api/line/friends/search?type=${type}&q=${encodeURIComponent(q)}`, {
        headers: { 'x-line-session': sessionId },
      });
      const data = (await res.json()) as { user?: ExtraFriend | null; error?: string };
      if (!res.ok) throw new Error(data.error || '検索に失敗しました');
      setFoundUser(data.user || null);
      setSearchDone(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '検索に失敗しました');
    } finally {
      setSearching(false);
    }
  };

  const handleAdd = async (mid: string) => {
    setAddingMid(mid);
    try {
      const res = await fetch('/api/line/friends/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({ mid }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || '追加に失敗しました');
      showToast('友だちに追加しました');
      setRecos((prev) => prev.filter((u) => u.mid !== mid));
      setFoundUser((prev) => (prev?.mid === mid ? null : prev));
      onAdded();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '追加に失敗しました');
    } finally {
      setAddingMid('');
    }
  };

  const startQrScan = async () => {
    const Detector = (window as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => {
        detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
      };
    }).BarcodeDetector;
    if (!Detector) {
      showToast('このブラウザはカメラQR読取に未対応です。URLを貼り付けてください');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScanning(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new Detector({ formats: ['qr_code'] });
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const hits = await detector.detect(videoRef.current);
          const value = hits[0]?.rawValue?.trim();
          if (value) {
            stopCamera();
            setQuery(value);
            void runSearch('ticket', value);
            return;
          }
        } catch {
          // continue scanning
        }
        window.setTimeout(() => void tick(), 350);
      };
      window.setTimeout(() => void tick(), 400);
    } catch {
      stopCamera();
      showToast('カメラを起動できませんでした');
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white text-[#111827] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
          <div className="flex items-center gap-2 font-bold">
            <UserPlus className="h-5 w-5 text-[#06C755]" />
            <span>友だち追加</span>
          </div>
          <button type="button" onClick={onClose} aria-label="閉じる" className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 border-b border-[#F3F4F6] bg-[#F9FAFB] p-2 text-[11px] font-semibold">
          {(
            [
              { id: 'id', label: 'ID検索' },
              { id: 'phone', label: '電話番号' },
              { id: 'qr', label: 'QR読取' },
              { id: 'reco', label: '知り合いかも' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setFoundUser(null);
                setSearchDone(false);
              }}
              className={`rounded-lg py-1.5 cursor-pointer ${
                tab === t.id ? 'bg-white text-[#06C755] shadow-xs' : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'reco' ? (
            loadingReco ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-[#06C755]" />
              </div>
            ) : recos.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#6B7280]">現在「知り合いかも」は表示されていません</p>
            ) : (
              <div className="space-y-2">
                {recos.map((u) => (
                  <div key={u.mid} className="flex items-center gap-3 rounded-xl border border-[#F3F4F6] p-2.5">
                    <SmallAvatar src={u.pictureUrl} name={u.displayName} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{u.displayName}</div>
                      {u.statusMessage && <div className="truncate text-xs text-[#6B7280]">{u.statusMessage}</div>}
                    </div>
                    <button
                      type="button"
                      disabled={addingMid === u.mid}
                      onClick={() => void handleAdd(u.mid)}
                      className="rounded-lg bg-[#06C755] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#05B34C] disabled:opacity-50 cursor-pointer"
                    >
                      追加
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-3">
              {tab === 'qr' && (
                <div className="space-y-2">
                  {scanning ? (
                    <div className="overflow-hidden rounded-xl bg-black">
                      <video ref={videoRef} playsInline muted className="h-48 w-full object-cover" />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startQrScan()}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#06C755] bg-[#ECFDF3] py-4 text-xs font-bold text-[#047857] hover:bg-[#DCFCE7] cursor-pointer"
                    >
                      <Camera className="h-4 w-4" />
                      カメラでQRコードをスキャン
                    </button>
                  )}
                  <p className="text-[11px] text-[#6B7280]">または LINE友だち追加リンク / チケットIDを貼り付け：</p>
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void runSearch();
                  }}
                  placeholder={
                    tab === 'id'
                      ? 'LINE ID を入力'
                      : tab === 'phone'
                        ? '電話番号（例: 09012345678）'
                        : 'https://line.me/ti/p/... またはID'
                  }
                  className="h-10 flex-1 rounded-xl border border-[#D1D5DB] px-3 text-sm outline-none focus:border-[#06C755]"
                />
                <button
                  type="button"
                  disabled={searching || !query.trim()}
                  onClick={() => void runSearch()}
                  className="flex h-10 items-center gap-1 rounded-xl bg-[#06C755] px-4 text-xs font-bold text-white hover:bg-[#05B34C] disabled:opacity-50 cursor-pointer"
                >
                  {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  検索
                </button>
              </div>

              {foundUser && (
                <div className="flex items-center gap-3 rounded-xl border border-[#D1FAE5] bg-[#ECFDF3] p-3">
                  <SmallAvatar src={foundUser.pictureUrl} name={foundUser.displayName} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{foundUser.displayName}</div>
                    {foundUser.statusMessage && (
                      <div className="truncate text-xs text-[#4B5563]">{foundUser.statusMessage}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={addingMid === foundUser.mid}
                    onClick={() => void handleAdd(foundUser.mid)}
                    className="rounded-lg bg-[#06C755] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#05B34C] disabled:opacity-50 cursor-pointer"
                  >
                    {addingMid === foundUser.mid ? '追加中...' : '追加'}
                  </button>
                </div>
              )}

              {searchDone && !foundUser && (
                <p className="py-4 text-center text-xs text-[#6B7280]">該当するユーザーが見つかりませんでした</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. Group Create / OpenChat Search & Join / OpenChat Create Modal
// -----------------------------------------------------------------------------
export function GroupOrSquareModal({
  sessionId,
  friends,
  myDisplayName,
  onClose,
  onCreated,
  showToast,
}: {
  sessionId: string;
  friends: ExtraFriend[];
  myDisplayName: string;
  onClose: () => void;
  onCreated: (mid?: string, name?: string, type?: 'group' | 'square') => void;
  showToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'group' | 'sq_search' | 'sq_create'>('group');
  const [groupName, setGroupName] = useState('');
  const [selectedMids, setSelectedMids] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);

  const [sqQuery, setSqQuery] = useState('');
  const [sqResults, setSqResults] = useState<
    Array<{ mid: string; name: string; desc: string; pictureUrl: string; memberCount?: number }>
  >([]);
  const [sqNickname, setSqNickname] = useState(myDisplayName || '');
  const [sqPassCode, setSqPassCode] = useState('');
  const [sqName, setSqName] = useState('');
  const [sqDesc, setSqDesc] = useState('');

  const toggleMid = (mid: string) => {
    setSelectedMids((prev) => {
      const next = new Set(prev);
      if (next.has(mid)) next.delete(mid);
      else next.add(mid);
      return next;
    });
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      showToast('グループ名を入力してください');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/line/group/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({ name: groupName.trim(), memberMids: Array.from(selectedMids) }),
      });
      const data = (await res.json()) as { chatMid?: string; name?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'グループ作成に失敗しました');
      showToast('グループを作成しました');
      onCreated(data.chatMid, data.name || groupName.trim(), 'group');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'グループ作成に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const handleSearchSquare = async () => {
    if (!sqQuery.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/line/square/search?q=${encodeURIComponent(sqQuery.trim())}`, {
        headers: { 'x-line-session': sessionId },
      });
      const data = (await res.json()) as {
        squares?: Array<{ mid: string; name: string; desc: string; pictureUrl: string; memberCount?: number }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || '検索に失敗しました');
      setSqResults(Array.isArray(data.squares) ? data.squares : []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '検索に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinSquare = async (squareMid: string, name: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/line/square/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({
          squareMid,
          displayName: sqNickname.trim() || myDisplayName || '参加者',
          passCode: sqPassCode.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || '参加に失敗しました');
      showToast(`「${name}」に参加しました`);
      onCreated();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '参加に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSquare = async () => {
    if (!sqName.trim()) {
      showToast('オープンチャット名を入力してください');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/line/square/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({
          name: sqName.trim(),
          description: sqDesc.trim(),
          displayName: sqNickname.trim() || myDisplayName || '管理者',
          searchable: true,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || '作成に失敗しました');
      showToast('オープンチャットを作成しました');
      onCreated();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '作成に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white text-[#111827] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
          <div className="flex items-center gap-2 font-bold">
            <Users className="h-5 w-5 text-[#06C755]" />
            <span>グループ・オープンチャット</span>
          </div>
          <button type="button" onClick={onClose} aria-label="閉じる" className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 border-b border-[#F3F4F6] bg-[#F9FAFB] p-2 text-[11px] font-semibold">
          {(
            [
              { id: 'group', label: 'グループ作成' },
              { id: 'sq_search', label: 'オプチャ検索' },
              { id: 'sq_create', label: 'オプチャ作成' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg py-1.5 cursor-pointer ${
                tab === t.id ? 'bg-white text-[#06C755] shadow-xs' : 'text-[#6B7280]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {tab === 'group' && (
            <>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="グループ名"
                className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-sm outline-none focus:border-[#06C755]"
              />
              <div className="text-xs font-semibold text-[#6B7280]">招待する友だち ({selectedMids.size}人選択)</div>
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-[#F3F4F6] p-1.5">
                {friends.map((f) => {
                  const checked = selectedMids.has(f.mid);
                  return (
                    <button
                      key={f.mid}
                      type="button"
                      onClick={() => toggleMid(f.mid)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left cursor-pointer ${
                        checked ? 'bg-[#ECFDF3]' : 'hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <SmallAvatar src={f.pictureUrl} name={f.displayName} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.displayName}</span>
                      {checked && <Check className="h-4 w-4 text-[#06C755]" />}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCreateGroup()}
                className="h-10 w-full rounded-xl bg-[#06C755] text-sm font-bold text-white hover:bg-[#05B34C] disabled:opacity-50 cursor-pointer"
              >
                {busy ? '作成中...' : 'グループを作成'}
              </button>
            </>
          )}

          {tab === 'sq_search' && (
            <>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={sqQuery}
                  onChange={(e) => setSqQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSearchSquare();
                  }}
                  placeholder="キーワードでオプチャ検索"
                  className="h-10 flex-1 rounded-xl border border-[#D1D5DB] px-3 text-sm outline-none focus:border-[#06C755]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSearchSquare()}
                  className="h-10 rounded-xl bg-[#06C755] px-4 text-xs font-bold text-white cursor-pointer"
                >
                  検索
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={sqNickname}
                  onChange={(e) => setSqNickname(e.target.value)}
                  placeholder="参加時のニックネーム"
                  className="h-9 rounded-lg border border-[#D1D5DB] px-2.5 text-xs outline-none"
                />
                <input
                  type="text"
                  value={sqPassCode}
                  onChange={(e) => setSqPassCode(e.target.value)}
                  placeholder="参加コード（任意）"
                  className="h-9 rounded-lg border border-[#D1D5DB] px-2.5 text-xs outline-none"
                />
              </div>
              <div className="space-y-2">
                {sqResults.map((sq) => (
                  <div key={sq.mid} className="flex items-center gap-3 rounded-xl border border-[#F3F4F6] p-2.5">
                    <SmallAvatar src={sq.pictureUrl} name={sq.name} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{sq.name}</div>
                      <div className="truncate text-[11px] text-[#6B7280]">
                        {sq.memberCount ? `${sq.memberCount}人 · ` : ''}
                        {sq.desc || 'オープンチャット'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleJoinSquare(sq.mid, sq.name)}
                      className="rounded-lg bg-[#06C755] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      参加
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'sq_create' && (
            <>
              <input
                type="text"
                value={sqName}
                onChange={(e) => setSqName(e.target.value)}
                placeholder="オープンチャット名"
                className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-sm outline-none focus:border-[#06C755]"
              />
              <textarea
                rows={3}
                value={sqDesc}
                onChange={(e) => setSqDesc(e.target.value)}
                placeholder="説明文（任意）"
                className="w-full rounded-xl border border-[#D1D5DB] p-3 text-sm outline-none focus:border-[#06C755]"
              />
              <input
                type="text"
                value={sqNickname}
                onChange={(e) => setSqNickname(e.target.value)}
                placeholder="自分の表示名（ニックネーム）"
                className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-sm outline-none focus:border-[#06C755]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCreateSquare()}
                className="h-10 w-full rounded-xl bg-[#06C755] text-sm font-bold text-white hover:bg-[#05B34C] disabled:opacity-50 cursor-pointer"
              >
                {busy ? '作成中...' : 'オープンチャットを作成'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 4. Talk Tools Modal (Location / Contact / Poll / Amidakuji)
// -----------------------------------------------------------------------------
export function TalkToolsModal({
  sessionId,
  activeChatMid,
  friends,
  onSendText,
  onMessageSent,
  onClose,
  showToast,
}: {
  sessionId: string;
  activeChatMid: string;
  friends: ExtraFriend[];
  onSendText: (text: string) => Promise<void>;
  onMessageSent: (msg: ExtraMessage) => void;
  onClose: () => void;
  showToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'location' | 'contact' | 'poll' | 'amida'>('location');
  const [busy, setBusy] = useState(false);

  // Location
  const [locTitle, setLocTitle] = useState('現在地');
  const [locAddr, setLocAddr] = useState('');
  const [lat, setLat] = useState('35.681236');
  const [lng, setLng] = useState('139.767125');

  // Contact
  const [contactSearch, setContactSearch] = useState('');

  // Poll
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState('選択肢A\n選択肢B\n選択肢C');

  // Amidakuji
  const [amidaMembers, setAmidaMembers] = useState('Aさん\nBさん\nCさん');
  const [amidaPrizes, setAmidaPrizes] = useState('あたり\nハズレ\nハズレ');

  const fillCurrentGeo = () => {
    if (!navigator.geolocation) {
      showToast('位置情報が利用できません');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        showToast('現在地を取得しました');
      },
      () => showToast('位置情報の取得が許可されませんでした'),
    );
  };

  const sendLocation = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/line/messages/location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({
          to: activeChatMid,
          title: locTitle.trim() || '位置情報',
          address: locAddr.trim(),
          latitude: Number(lat),
          longitude: Number(lng),
        }),
      });
      const data = (await res.json()) as { message?: ExtraMessage; error?: string };
      if (!res.ok || !data.message) throw new Error(data.error || '位置情報の送信に失敗しました');
      onMessageSent(data.message);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '送信に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const sendContact = async (f: ExtraFriend) => {
    setBusy(true);
    try {
      const res = await fetch('/api/line/messages/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({
          to: activeChatMid,
          contactMid: f.mid,
          contactName: f.displayName,
        }),
      });
      const data = (await res.json()) as { message?: ExtraMessage; error?: string };
      if (!res.ok || !data.message) throw new Error(data.error || '連絡先の送信に失敗しました');
      onMessageSent(data.message);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '送信に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const sendPoll = async () => {
    const q = pollQ.trim();
    const opts = pollOpts
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!q || opts.length < 2) {
      showToast('質問と2つ以上の選択肢を入力してください');
      return;
    }
    const text = `【投票】${q}\n${opts.map((o, i) => `${i + 1}. ${o}`).join('\n')}\n※番号で返信してください`;
    setBusy(true);
    await onSendText(text);
    setBusy(false);
    onClose();
  };

  const sendAmida = async () => {
    const mems = amidaMembers.split('\n').map((s) => s.trim()).filter(Boolean);
    const prizes = amidaPrizes.split('\n').map((s) => s.trim()).filter(Boolean);
    if (mems.length < 2 || prizes.length === 0) {
      showToast('参加者2名以上と結果を入力してください');
      return;
    }
    const shuffled = [...mems];
    while (shuffled.length > prizes.length) prizes.push('ハズレ');
    const pool = prizes.slice(0, shuffled.length);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const lines = shuffled.map((m, i) => `・${m} → ${pool[i]}`);
    setBusy(true);
    await onSendText(`【あみだくじ結果】\n${lines.join('\n')}`);
    setBusy(false);
    onClose();
  };

  const filteredFriends = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter((f) => f.displayName.toLowerCase().includes(q));
  }, [contactSearch, friends]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white text-[#111827] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
          <span className="font-bold">トークツール</span>
          <button type="button" onClick={onClose} aria-label="閉じる" className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 border-b border-[#F3F4F6] bg-[#F9FAFB] p-2 text-[11px] font-semibold">
          {(
            [
              { id: 'location', label: '位置情報', Icon: MapPin },
              { id: 'contact', label: '連絡先', Icon: UserCheck },
              { id: 'poll', label: '投票', Icon: Vote },
              { id: 'amida', label: 'あみだ', Icon: Shuffle },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 cursor-pointer ${
                tab === id ? 'bg-white text-[#06C755] shadow-xs' : 'text-[#6B7280]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {tab === 'location' && (
            <>
              <button
                type="button"
                onClick={fillCurrentGeo}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#06C755] bg-[#ECFDF3] py-2 text-xs font-bold text-[#047857] cursor-pointer"
              >
                <MapPin className="h-4 w-4" />
                端末の現在地を取得
              </button>
              <input value={locTitle} onChange={(e) => setLocTitle(e.target.value)} placeholder="場所の名前" className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-sm" />
              <input value={locAddr} onChange={(e) => setLocAddr(e.target.value)} placeholder="住所（任意）" className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="緯度" className="h-9 rounded-lg border border-[#D1D5DB] px-2.5 text-xs" />
                <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="経度" className="h-9 rounded-lg border border-[#D1D5DB] px-2.5 text-xs" />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendLocation()}
                className="h-10 w-full rounded-xl bg-[#06C755] text-sm font-bold text-white cursor-pointer"
              >
                位置情報を送信
              </button>
            </>
          )}

          {tab === 'contact' && (
            <>
              <input
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="友だちを検索"
                className="h-9 w-full rounded-lg border border-[#D1D5DB] px-3 text-xs"
              />
              <div className="max-h-60 space-y-1 overflow-y-auto">
                {filteredFriends.map((f) => (
                  <button
                    key={f.mid}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendContact(f)}
                    className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    <SmallAvatar src={f.pictureUrl} name={f.displayName} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.displayName}</span>
                    <Send className="h-4 w-4 text-[#06C755]" />
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === 'poll' && (
            <>
              <input value={pollQ} onChange={(e) => setPollQ(e.target.value)} placeholder="質問（例: どこ行く？）" className="h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-sm" />
              <textarea rows={4} value={pollOpts} onChange={(e) => setPollOpts(e.target.value)} placeholder="選択肢を改行区切りで入力" className="w-full rounded-xl border border-[#D1D5DB] p-3 text-sm" />
              <button type="button" disabled={busy} onClick={() => void sendPoll()} className="h-10 w-full rounded-xl bg-[#06C755] text-sm font-bold text-white cursor-pointer">
                投票を送信
              </button>
            </>
          )}

          {tab === 'amida' && (
            <>
              <div>
                <div className="mb-1 text-xs font-semibold text-[#6B7280]">参加者（改行区切り）</div>
                <textarea rows={3} value={amidaMembers} onChange={(e) => setAmidaMembers(e.target.value)} className="w-full rounded-xl border border-[#D1D5DB] p-2.5 text-sm" />
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold text-[#6B7280]">結果（改行区切り）</div>
                <textarea rows={3} value={amidaPrizes} onChange={(e) => setAmidaPrizes(e.target.value)} className="w-full rounded-xl border border-[#D1D5DB] p-2.5 text-sm" />
              </div>
              <button type="button" disabled={busy} onClick={() => void sendAmida()} className="h-10 w-full rounded-xl bg-[#06C755] text-sm font-bold text-white cursor-pointer">
                シャッフルして送信
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 5. Thread Reply Side Panel
// -----------------------------------------------------------------------------
export function ThreadPanel({
  parent,
  messages,
  onSendReply,
  onClose,
}: {
  parent: ExtraMessage;
  messages: ExtraMessage[];
  onSendReply: (text: string, relatedMessageId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const replies = useMemo(
    () => messages.filter((m) => m.relatedMessageId === parent.id),
    [messages, parent.id],
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    await onSendReply(text.trim(), parent.id);
    setText('');
    setSending(false);
  };

  return (
    <div className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-sm flex-col border-l border-[#E5E7EB] bg-white shadow-2xl">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E5E7EB] px-4">
        <div className="flex items-center gap-2 font-bold text-[#111827]">
          <MessageSquare className="h-4 w-4 text-[#06C755]" />
          <span>スレッド</span>
          <span className="text-xs font-normal text-[#6B7280]">{replies.length}件</span>
        </div>
        <button type="button" onClick={onClose} aria-label="閉じる" className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF3] p-3">
          <div className="text-[11px] font-bold text-[#047857]">
            {parent.isMyMessage ? '自分' : parent.senderName || 'メンバー'}
          </div>
          <div className="mt-1 whitespace-pre-wrap text-sm text-[#111827]">{parent.text || `[${parent.kind}]`}</div>
        </div>
        <div className="h-px bg-[#F3F4F6]" />
        {replies.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#9CA3AF]">まだ返信はありません</p>
        ) : (
          replies.map((r) => (
            <div key={r.id} className="rounded-xl border border-[#F3F4F6] bg-[#F9FAFB] p-2.5">
              <div className="text-[11px] font-semibold text-[#374151]">
                {r.isMyMessage ? '自分' : r.senderName || 'メンバー'}
              </div>
              <div className="mt-0.5 whitespace-pre-wrap text-sm text-[#111827]">{r.text}</div>
            </div>
          ))
        )}
      </div>

      <form onSubmit={(e) => void submit(e)} className="flex items-center gap-2 border-t border-[#E5E7EB] p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="スレッドに返信..."
          className="h-9 flex-1 rounded-full bg-[#F3F4F6] px-3.5 text-sm outline-none"
        />
        <button
          type="submit"
          disabled={!text.trim() || sending}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#06C755] text-white disabled:bg-[#D1D5DB] cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 6. Room Extras Panel (Local Albums / Notes / Events + Group Admin Actions)
// -----------------------------------------------------------------------------
interface RoomAlbumItem {
  id: string;
  title: string;
  images: string[];
  createdAt: number;
}
interface RoomNoteItem {
  id: string;
  text: string;
  createdAt: number;
}
interface RoomEventItem {
  id: string;
  title: string;
  date: string;
  note: string;
  joined: boolean;
}
interface RoomStore {
  albums: RoomAlbumItem[];
  notes: RoomNoteItem[];
  events: RoomEventItem[];
}

function loadRoomStore(roomMid: string): RoomStore {
  try {
    const raw = window.localStorage.getItem(`line_room_extras_${roomMid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RoomStore>;
      return {
        albums: Array.isArray(parsed.albums) ? parsed.albums : [],
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
      };
    }
  } catch {
    // ignore
  }
  return { albums: [], notes: [], events: [] };
}

function saveRoomStore(roomMid: string, data: RoomStore) {
  try {
    window.localStorage.setItem(`line_room_extras_${roomMid}`, JSON.stringify(data));
  } catch {
    // quota full
  }
}

export function RoomExtrasPanel({
  mode,
  sessionId,
  roomMid,
  roomName,
  roomType,
  members,
  friends,
  onClose,
  onRenamed,
  onRefreshMembers,
  onPinAnnouncement,
  showToast,
}: {
  mode: 'albums' | 'notes' | 'events' | 'group_admin';
  sessionId: string;
  roomMid: string;
  roomName: string;
  roomType: 'direct' | 'group' | 'square';
  members: ExtraRoomMember[];
  friends: ExtraFriend[];
  onClose: () => void;
  onRenamed: (newName: string) => void;
  onRefreshMembers?: () => void;
  onPinAnnouncement: (text: string) => void;
  showToast: (msg: string) => void;
}) {
  const [store, setStore] = useState<RoomStore>(() => loadRoomStore(roomMid));
  const [albumTitle, setAlbumTitle] = useState('');
  const [noteText, setNoteText] = useState('');
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventNote, setEventNote] = useState('');
  const [newGroupName, setNewGroupName] = useState(roomName);
  const [busy, setBusy] = useState(false);

  const updateStore = (next: RoomStore) => {
    setStore(next);
    saveRoomStore(roomMid, next);
  };

  const handleAddAlbumPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    if (files.length === 0) return;
    const title = albumTitle.trim() || `アルバム ${new Date().toLocaleDateString('ja-JP')}`;
    Promise.all(
      files.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => resolve('');
            reader.readAsDataURL(file);
          }),
      ),
    ).then((urls) => {
      const valid = urls.filter(Boolean);
      if (valid.length === 0) return;
      updateStore({
        ...store,
        albums: [{ id: `alb-${Date.now()}`, title, images: valid, createdAt: Date.now() }, ...store.albums],
      });
      setAlbumTitle('');
      showToast('アルバムを追加しました');
    });
  };

  const handleAddNote = () => {
    if (!noteText.trim()) return;
    updateStore({
      ...store,
      notes: [{ id: `note-${Date.now()}`, text: noteText.trim(), createdAt: Date.now() }, ...store.notes],
    });
    setNoteText('');
    showToast('ノートを作成しました');
  };

  const handleAddEvent = () => {
    if (!eventTitle.trim() || !eventDate) {
      showToast('タイトルと日時を入力してください');
      return;
    }
    updateStore({
      ...store,
      events: [
        { id: `ev-${Date.now()}`, title: eventTitle.trim(), date: eventDate, note: eventNote.trim(), joined: true },
        ...store.events,
      ],
    });
    setEventTitle('');
    setEventDate('');
    setEventNote('');
    showToast('イベントを作成しました');
  };

  const handleRenameGroup = async () => {
    if (!newGroupName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/line/group/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({ to: roomMid, name: newGroupName.trim() }),
      });
      const data = (await res.json()) as { name?: string; error?: string };
      if (!res.ok) throw new Error(data.error || '変更に失敗しました');
      onRenamed(data.name || newGroupName.trim());
      showToast('グループ名を変更しました');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '変更に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const handleInviteFriend = async (mid: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/line/group/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({ to: roomMid, memberMids: [mid] }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || '招待に失敗しました');
      showToast('招待しました');
      onRefreshMembers?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '招待に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const handleKickMember = async (mid: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/line/group/kick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({ to: roomMid, targetMid: mid }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || '削除に失敗しました');
      showToast('メンバーを削除しました');
      onRefreshMembers?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '削除に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const titleMap = {
    albums: 'アルバム',
    notes: 'ノート',
    events: 'イベント',
    group_admin: 'グループ管理',
  };

  const memberMids = new Set(members.map((m) => m.mid));
  const invitable = friends.filter((f) => !memberMids.has(f.mid));

  return (
    <div className="fixed inset-0 z-[72] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white text-[#111827] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
          <span className="font-bold">{titleMap[mode]}</span>
          <button type="button" onClick={onClose} aria-label="閉じる" className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {mode === 'albums' && (
            <>
              <input
                value={albumTitle}
                onChange={(e) => setAlbumTitle(e.target.value)}
                placeholder="アルバム名"
                className="h-9 w-full rounded-lg border border-[#D1D5DB] px-3 text-sm"
              />
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#06C755] bg-[#ECFDF3] py-3 text-xs font-bold text-[#047857]">
                <ImageIcon className="h-4 w-4" />
                写真を選んでアルバムを作成（端末保存）
                <input type="file" accept="image/*" multiple className="hidden" onChange={handleAddAlbumPhotos} />
              </label>
              {store.albums.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#9CA3AF]">アルバムはまだありません</p>
              ) : (
                store.albums.map((alb) => (
                  <div key={alb.id} className="rounded-xl border border-[#F3F4F6] p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-sm font-bold">{alb.title}</span>
                      <button
                        type="button"
                        onClick={() => updateStore({ ...store, albums: store.albums.filter((a) => a.id !== alb.id) })}
                        className="text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {alb.images.map((src, i) => (
                        <img key={i} src={src} alt={alb.title} className="aspect-square w-full rounded-lg object-cover" />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {mode === 'notes' && (
            <>
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="ノートの本文を入力..."
                className="w-full rounded-xl border border-[#D1D5DB] p-2.5 text-sm"
              />
              <button
                type="button"
                onClick={handleAddNote}
                className="flex h-9 w-full items-center justify-center gap-1 rounded-xl bg-[#06C755] text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                ノートを追加
              </button>
              {store.notes.map((n) => (
                <div key={n.id} className="rounded-xl border border-[#F3F4F6] bg-[#F9FAFB] p-3">
                  <div className="whitespace-pre-wrap text-sm">{n.text}</div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#6B7280]">
                    <span>{new Date(n.createdAt).toLocaleString('ja-JP')}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onPinAnnouncement(n.text)}
                        className="inline-flex items-center gap-0.5 text-[#06C755] hover:underline cursor-pointer"
                      >
                        <Pin className="h-3 w-3" />
                        アナウンス固定
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStore({ ...store, notes: store.notes.filter((x) => x.id !== n.id) })}
                        className="text-[#EF4444] cursor-pointer"
                      >
                        削除
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}

          {mode === 'events' && (
            <>
              <input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="イベント名" className="h-9 w-full rounded-lg border border-[#D1D5DB] px-3 text-sm" />
              <input type="datetime-local" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="h-9 w-full rounded-lg border border-[#D1D5DB] px-3 text-sm" />
              <input value={eventNote} onChange={(e) => setEventNote(e.target.value)} placeholder="メモ・場所（任意）" className="h-9 w-full rounded-lg border border-[#D1D5DB] px-3 text-sm" />
              <button type="button" onClick={handleAddEvent} className="flex h-9 w-full items-center justify-center gap-1 rounded-xl bg-[#06C755] text-xs font-bold text-white cursor-pointer">
                <Calendar className="h-4 w-4" />
                イベントを作成
              </button>
              {store.events.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-[#F3F4F6] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold">{ev.title}</div>
                      <div className="text-xs text-[#6B7280]">{ev.date.replace('T', ' ')}</div>
                      {ev.note && <div className="mt-1 text-xs text-[#374151]">{ev.note}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => updateStore({ ...store, events: store.events.filter((x) => x.id !== ev.id) })}
                      className="text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateStore({
                        ...store,
                        events: store.events.map((x) => (x.id === ev.id ? { ...x, joined: !x.joined } : x)),
                      })
                    }
                    className={`mt-2 rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                      ev.joined ? 'bg-[#ECFDF3] text-[#047857]' : 'bg-[#F3F4F6] text-[#374151]'
                    }`}
                  >
                    {ev.joined ? '参加予定' : '参加する'}
                  </button>
                </div>
              ))}
            </>
          )}

          {mode === 'group_admin' && roomType === 'group' && (
            <>
              <div>
                <div className="mb-1 text-xs font-semibold text-[#6B7280]">グループ名を変更</div>
                <div className="flex gap-2">
                  <input
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-[#D1D5DB] px-3 text-sm"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRenameGroup()}
                    className="h-9 rounded-lg bg-[#06C755] px-3 text-xs font-bold text-white cursor-pointer"
                  >
                    保存
                  </button>
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold text-[#6B7280]">友だちを招待</div>
                <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-[#F3F4F6] p-1.5">
                  {invitable.length === 0 ? (
                    <div className="p-2 text-xs text-[#9CA3AF]">招待できる友だちがいません</div>
                  ) : (
                    invitable.map((f) => (
                      <div key={f.mid} className="flex items-center justify-between gap-2 px-1 py-1">
                        <span className="truncate text-xs font-medium">{f.displayName}</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleInviteFriend(f.mid)}
                          className="rounded bg-[#06C755] px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          招待
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold text-[#6B7280]">メンバー管理</div>
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-[#F3F4F6] p-1.5">
                  {members.map((m) => (
                    <div key={m.mid} className="flex items-center justify-between gap-2 px-1 py-1">
                      <span className="truncate text-xs font-medium">{m.displayName}</span>
                      {!m.isSelf && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleKickMember(m.mid)}
                          className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[#DC2626] cursor-pointer"
                        >
                          削除
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 7. Expanded Settings Modal (General / Notifications / Wallpaper / Account / Block List / Hidden Chats)
// -----------------------------------------------------------------------------
export function LineSettingsModal({
  sessionId,
  prefs,
  onUpdatePrefs,
  sessionAccessToken,
  sessionExportJson,
  copiedToken,
  copiedExport,
  onCopyToken,
  onCopyExport,
  onLogout,
  chats,
  messages,
  onClose,
  showToast,
}: {
  sessionId: string;
  prefs: LinePrefs;
  onUpdatePrefs: (patch: Partial<LinePrefs>) => void;
  sessionAccessToken: string;
  sessionExportJson: string;
  copiedToken: boolean;
  copiedExport: boolean;
  onCopyToken: () => void;
  onCopyExport: () => void;
  onLogout: () => void;
  chats: ExtraChat[];
  messages: ExtraMessage[];
  onClose: () => void;
  showToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'general' | 'account' | 'blocked' | 'hidden'>('general');
  const [blocked, setBlocked] = useState<ExtraFriend[]>([]);
  const [loadingBlocked, setLoadingBlocked] = useState(false);

  const loadBlocked = useCallback(async () => {
    setLoadingBlocked(true);
    try {
      const res = await fetch('/api/line/friends/blocked', { headers: { 'x-line-session': sessionId } });
      const data = (await res.json()) as { users?: ExtraFriend[] };
      setBlocked(Array.isArray(data.users) ? data.users : []);
    } catch {
      setBlocked([]);
    } finally {
      setLoadingBlocked(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (tab === 'blocked') void loadBlocked();
  }, [tab, loadBlocked]);

  const handleUnblock = async (mid: string) => {
    try {
      const res = await fetch('/api/line/friends/unblock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-session': sessionId },
        body: JSON.stringify({ mid }),
      });
      if (!res.ok) throw new Error('解除に失敗しました');
      setBlocked((prev) => prev.filter((u) => u.mid !== mid));
      showToast('ブロックを解除しました');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '解除に失敗しました');
    }
  };

  const handleToggleDesktopNotify = async () => {
    if (!prefs.desktopNotify && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        showToast('ブラウザ通知が許可されませんでした');
        return;
      }
    }
    onUpdatePrefs({ desktopNotify: !prefs.desktopNotify });
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUpdatePrefs({ wallpaperImage: String(reader.result || ''), wallpaper: 'custom' });
      showToast('トーク背景を変更しました');
    };
    reader.readAsDataURL(file);
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      chatCount: chats.length,
      chats,
      currentMessages: messages,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `line-backup-${Date.now()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('履歴バックアップを保存しました');
  };

  const hiddenList = chats.filter((c) => prefs.hiddenChats.includes(c.mid));

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white text-[#111827] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
          <div className="flex items-center gap-2 font-bold">
            <KeyRound className="h-5 w-5 text-[#06C755]" />
            <span>LINE設定</span>
          </div>
          <button type="button" onClick={onClose} aria-label="閉じる" className="rounded-lg p-1 hover:bg-[#F3F4F6] cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 border-b border-[#F3F4F6] bg-[#F9FAFB] p-2 text-[11px] font-semibold">
          {(
            [
              { id: 'general', label: '一般・通知' },
              { id: 'account', label: '端末・保存' },
              { id: 'blocked', label: 'ブロック' },
              { id: 'hidden', label: '非表示' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg py-1.5 cursor-pointer ${
                tab === t.id ? 'bg-white text-[#06C755] shadow-xs' : 'text-[#6B7280]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
          {tab === 'general' && (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#6B7280]">
                  <Bell className="h-3.5 w-3.5" />
                  通知・自動更新
                </div>
                <label className="flex items-center justify-between rounded-xl border border-[#F3F4F6] px-3 py-2.5 cursor-pointer">
                  <span>リアルタイム自動更新</span>
                  <input type="checkbox" checked={prefs.autoRefresh} onChange={() => onUpdatePrefs({ autoRefresh: !prefs.autoRefresh })} className="h-4 w-4 accent-[#06C755]" />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-[#F3F4F6] px-3 py-2.5 cursor-pointer">
                  <span>新着通知音（チャイム）</span>
                  <input type="checkbox" checked={prefs.soundEnabled} onChange={() => onUpdatePrefs({ soundEnabled: !prefs.soundEnabled })} className="h-4 w-4 accent-[#06C755]" />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-[#F3F4F6] px-3 py-2.5 cursor-pointer">
                  <span>デスクトップ通知</span>
                  <input type="checkbox" checked={prefs.desktopNotify} onChange={() => void handleToggleDesktopNotify()} className="h-4 w-4 accent-[#06C755]" />
                </label>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-[#6B7280]">文字サイズ</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'sm', label: '小' },
                      { id: 'md', label: '標準' },
                      { id: 'lg', label: '大' },
                    ] as const
                  ).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => onUpdatePrefs({ fontSize: sz.id })}
                      className={`rounded-xl border py-2 text-xs font-bold cursor-pointer ${
                        prefs.fontSize === sz.id
                          ? 'border-[#06C755] bg-[#ECFDF3] text-[#047857]'
                          : 'border-[#E5E7EB] text-[#374151]'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-[#6B7280]">トーク背景</div>
                <div className="grid grid-cols-3 gap-2">
                  {CHAT_WALLPAPER_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onUpdatePrefs({ wallpaper: p.id, wallpaperImage: '' })}
                      className={`flex items-center gap-2 rounded-xl border p-2 text-xs font-medium cursor-pointer ${
                        prefs.wallpaper === p.id && !prefs.wallpaperImage
                          ? 'border-[#06C755] bg-[#ECFDF3]'
                          : 'border-[#E5E7EB]'
                      }`}
                    >
                      <span className={`h-5 w-5 rounded-full border border-black/10 ${p.swatchClass}`} />
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
                <label className="mt-2 flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#D1D5DB] py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]">
                  <ImageIcon className="h-4 w-4" />
                  画像から背景を選ぶ
                  <input type="file" accept="image/*" className="hidden" onChange={handleWallpaperUpload} />
                </label>
              </div>
            </>
          )}

          {tab === 'account' && (
            <>
              <div className="rounded-xl border border-[#F3F4F6] bg-[#F9FAFB] p-3 text-xs text-[#374151]">
                <div className="font-bold">現在のログイン端末</div>
                <div className="mt-1 text-[#6B7280]">{navigator.userAgent}</div>
              </div>

              <button
                type="button"
                onClick={handleExportBackup}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#06C755] bg-[#ECFDF3] text-xs font-bold text-[#047857] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                トーク履歴バックアップをJSON保存
              </button>

              {sessionAccessToken && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#374151]">アクセストークン</span>
                    <button type="button" onClick={onCopyToken} className="inline-flex items-center gap-1 font-semibold text-[#06C755] cursor-pointer">
                      {copiedToken ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedToken ? 'コピーしました' : 'コピー'}
                    </button>
                  </div>
                  <input readOnly value={sessionAccessToken} className="h-9 w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] px-2.5 font-mono text-[11px]" />
                </div>
              )}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#374151]">セッション復元JSON</span>
                  <button type="button" onClick={onCopyExport} className="inline-flex items-center gap-1 font-semibold text-[#06C755] cursor-pointer">
                    {copiedExport ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedExport ? 'コピーしました' : 'コピー'}
                  </button>
                </div>
                <textarea readOnly rows={4} value={sessionExportJson} className="w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] p-2 font-mono text-[11px]" />
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-bold text-[#DC2626] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                ログアウト
              </button>
            </>
          )}

          {tab === 'blocked' && (
            loadingBlocked ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-[#06C755]" />
              </div>
            ) : blocked.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-xs text-[#6B7280]">
                <Shield className="h-8 w-8 text-[#D1D5DB]" />
                <span>ブロック中のアカウントはありません</span>
              </div>
            ) : (
              <div className="space-y-2">
                {blocked.map((u) => (
                  <div key={u.mid} className="flex items-center gap-3 rounded-xl border border-[#F3F4F6] p-2.5">
                    <SmallAvatar src={u.pictureUrl} name={u.displayName} />
                    <span className="min-w-0 flex-1 truncate font-medium">{u.displayName}</span>
                    <button
                      type="button"
                      onClick={() => void handleUnblock(u.mid)}
                      className="rounded-lg border border-[#D1D5DB] px-3 py-1 text-xs font-semibold hover:bg-[#F3F4F6] cursor-pointer"
                    >
                      解除
                    </button>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'hidden' && (
            hiddenList.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#6B7280]">非表示中のトークはありません</p>
            ) : (
              <div className="space-y-2">
                {hiddenList.map((c) => (
                  <div key={c.mid} className="flex items-center gap-3 rounded-xl border border-[#F3F4F6] p-2.5">
                    <SmallAvatar src={c.pictureUrl} name={c.name} />
                    <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePrefs({ hiddenChats: prefs.hiddenChats.filter((id) => id !== c.mid) })
                      }
                      className="rounded-lg bg-[#ECFDF3] px-3 py-1 text-xs font-bold text-[#047857] cursor-pointer"
                    >
                      再表示
                    </button>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
