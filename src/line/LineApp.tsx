import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  User as UserIcon,
  Users,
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
  type: 'group' | 'direct';
  memberCount?: number;
  lastMessage: string;
  lastTime: number;
  unreadCount: number;
  pictureUrl: string;
}

interface LineMessage {
  id: string;
  from: string;
  text: string;
  contentType: string;
  createdTime: number;
  isMyMessage: boolean;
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
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [friends, setFriends] = useState<LineFriend[]>([]);
  const [chats, setChats] = useState<LineChat[]>([]);
  const [activeChat, setActiveChat] = useState<{
    mid: string;
    name: string;
    type: 'group' | 'direct';
    memberCount?: number;
    pictureUrl: string;
  } | null>(null);
  const [messages, setMessages] = useState<LineMessage[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [composerText, setComposerText] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string>('');

  // Session export modal
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [sessionExportJson, setSessionExportJson] = useState<string>('');
  const [sessionAccessToken, setSessionAccessToken] = useState<string>('');
  const [copiedExport, setCopiedExport] = useState<boolean>(false);
  const [copiedToken, setCopiedToken] = useState<boolean>(false);

  const msgEndRef = useRef<HTMLDivElement | null>(null);
  const qrPollRef = useRef<number | null>(null);
  const pwPollRef = useRef<number | null>(null);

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
    setActiveChat(null);
    setMessages([]);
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

  const startQrLogin = useCallback(async () => {
    if (isGas) return;
    stopPolling();
    setQrUrl('');
    setQrDataUrl('');
    setQrExpiresAt(0);
    setQrRemainingSec(0);
    setCopiedQrLink(false);
    setQrPin('');
    setQrStatus('loading');
    setQrStatusText('QRコードを発行しています...');
    try {
      const res = await fetch('/api/line/login/qr/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device }),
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
        const chData = (await chRes.json()) as { chats?: LineChat[] };
        setChats(Array.isArray(chData.chats) ? chData.chats : []);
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

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = composerText.trim();
    if (!text || !activeChat || !sessionId || sending) return;
    setSending(true);
    setChatError('');
    try {
      const res = await fetch('/api/line/messages/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-line-session': sessionId,
        },
        body: JSON.stringify({ to: activeChat.mid, text }),
      });
      const data = (await res.json()) as { message?: LineMessage; error?: string };
      if (!res.ok || !data.message) {
        throw new Error(data.error || '送信に失敗しました。');
      }
      setComposerText('');
      setMessages((prev) => [...prev, data.message!]);
      setChats((prev) => {
        const idx = prev.findIndex((c) => c.mid === activeChat.mid);
        if (idx === -1) return prev;
        const updated = {
          ...prev[idx],
          lastMessage: text,
          lastTime: data.message!.createdTime,
        };
        return [updated, ...prev.filter((_, i) => i !== idx)];
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : '送信に失敗しました。');
    } finally {
      setSending(false);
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

  const totalUnread = useMemo(
    () => chats.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [chats],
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
    if (!q) return chats;
    return chats.filter(
      (c) => c.name.toLowerCase().includes(q) || c.lastMessage.toLowerCase().includes(q),
    );
  }, [chats, searchQuery]);

  // GAS fallback view
  if (isGas) {
    return (
      <div className="flex h-[100dvh] w-full flex-col bg-[#F4F6F8] text-[#111827]">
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
      <div className="flex h-[100dvh] w-full items-center justify-center bg-[#F4F6F8] text-[#111827]">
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
      <div className="flex min-h-[100dvh] w-full flex-col bg-[#F5F6F8] text-[#111827]">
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
                    onClick={() => void startQrLogin()}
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
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white text-[#111827]">
      {/* Top bar (matches official LINE desktop titlebar + service switcher) */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-white px-3">
        <div className="flex items-center gap-2">
          <LineLogoMark size={26} />
          <span className="text-[15px] font-bold tracking-tight text-[#111827]">LINE</span>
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
          <div className="flex items-center gap-2 border-b border-[#F3F4F6] px-3 py-2.5">
            <div className="flex flex-1 items-center gap-2 rounded-lg bg-[#F3F4F6] px-2.5 py-1.5">
              <Search className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={mainTab === 'friends' ? '友だちを検索' : 'トークを検索'}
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
            ) : filteredChats.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-[#9CA3AF]">
                {loadingList ? '読み込み中...' : 'トーク履歴がありません'}
              </p>
            ) : (
              filteredChats.map((c) => (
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
                    isGroup={c.type === 'group'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13.5px] font-semibold text-[#111827]">
                        {c.name}
                        {c.memberCount && c.memberCount > 0 && (
                          <span className="ml-1 text-xs font-normal text-[#6B7280]">
                            ({c.memberCount})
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
              ))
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
                    isGroup={activeChat.type === 'group'}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-bold leading-tight text-[#111827]">
                      {activeChat.name}
                      {activeChat.memberCount && activeChat.memberCount > 0 && (
                        <span className="ml-1 text-xs font-medium text-[#1F2937]/75">
                          ({activeChat.memberCount})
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
                  messages.map((m) => (
                    <div
                      key={m.id || `${m.createdTime}-${m.text}`}
                      className={`flex items-end gap-1.5 ${
                        m.isMyMessage ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!m.isMyMessage && (
                        <Avatar
                          src={activeChat.type === 'direct' ? activeChat.pictureUrl : ''}
                          name={activeChat.name}
                          size={32}
                        />
                      )}
                      {m.isMyMessage && (
                        <div className="flex shrink-0 flex-col items-end text-[10px] leading-tight text-[#1F2937]/80 tabular-nums">
                          <span>{formatMessageTime(m.createdTime)}</span>
                        </div>
                      )}
                      <div
                        className={`max-w-[74%] whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-[14px] leading-snug text-[#111827] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
                          m.isMyMessage
                            ? 'rounded-tr-[4px] bg-[#8DE055]'
                            : 'rounded-tl-[4px] bg-white'
                        }`}
                      >
                        {m.text}
                      </div>
                      {!m.isMyMessage && (
                        <div className="shrink-0 text-[10px] leading-tight text-[#1F2937]/80 tabular-nums">
                          {formatMessageTime(m.createdTime)}
                        </div>
                      )}
                    </div>
                  ))
                )}
                <div ref={msgEndRef} />
              </div>

              {/* Message Composer */}
              <form
                onSubmit={handleSendMessage}
                className="flex shrink-0 items-end gap-2 border-t border-[#E5E7EB] bg-white px-3 py-2.5"
              >
                <textarea
                  rows={1}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder="メッセージを入力"
                  className="max-h-28 min-h-[38px] flex-1 resize-none rounded-2xl bg-[#F3F4F6] px-4 py-2 text-[14px] text-[#111827] placeholder-[#9CA3AF] outline-none focus:ring-2 focus:ring-[#06C755]/25"
                />
                <button
                  type="submit"
                  disabled={sending || !composerText.trim()}
                  aria-label="送信"
                  className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#06C755] text-white transition-colors hover:bg-[#05B34C] disabled:bg-[#D1D5DB] cursor-pointer"
                >
                  {sending ? (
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
    </div>
  );
}
