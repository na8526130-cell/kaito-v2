import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import KaitoTubeApp from '../KaitoTubeApp';
import KaitoNicoApp from '../nico/KaitoNicoApp';
import IptvApp from '../IptvApp';
import KaitoMusicApp from '../gmusic/App';
import KaitoAbemaApp from '../abema/App';
import KaitoDownloaderApp from '../downloader/App';
import BiliApp from '../bili/App';
import InstagramApp from '../instagram/InstagramApp';
import UnblockApp from '../unblock/UnblockApp';
import LineApp from '../line/LineApp';
import { isGasRuntime } from '../utils/runtime';
import type { ActiveService } from '../App';

import {
  acceptTerms,
  fetchOsStats,
  isTermsAccepted,
  listStoreApps,
  loadLocalWallpaper,
  logoutUser,
  saveWorkspace,
} from './api';
import { getVisibleAppsForRole } from './registry';
import type { OsDeviceMode, OsStats, OsStoreApp, OsUser, OsWindowState } from './types';

import BootScreen from './components/BootScreen';
import TermsGate from './components/TermsGate';
import AuthScreen from './components/AuthScreen';
import ModePicker from './components/ModePicker';
import DesktopOS from './components/DesktopOS';
import MobileOS from './components/MobileOS';

import KaitoSearchApp from './apps/KaitoSearchApp';
import KaitoToolsApp from './apps/KaitoToolsApp';
import KaitoDropApp from './apps/KaitoDropApp';
import KaitoPasteApp from './apps/KaitoPasteApp';
import KaitoGamesApp from './apps/KaitoGamesApp';
import KaitoMailApp from './apps/KaitoMailApp';
import KaitoShortApp from './apps/KaitoShortApp';
import KaitoLinkApp from './apps/KaitoLinkApp';
import KaitoTranslateApp from './apps/KaitoTranslateApp';
import KaitoWikiApp from './apps/KaitoWikiApp';
import KaitoDictApp from './apps/KaitoDictApp';
import KaitoAppStore from './apps/KaitoAppStore';
import KaitoStudioApp from './apps/KaitoStudioApp';
import KaitoSettingsApp from './apps/KaitoSettingsApp';
import KaitoOwnerConsole from './apps/KaitoOwnerConsole';

type Stage = 'boot' | 'terms' | 'auth' | 'mode' | 'os';

const GUEST_MODE_KEY = 'kaito_os_guest_mode_v1';
const GUEST_ORDER_KEY = 'kaito_os_guest_app_order_v1';

function loadGuestAppOrder(): string[] {
  try {
    const raw = window.localStorage.getItem(GUEST_ORDER_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function createGuestUser(): OsUser {
  const now = new Date().toISOString();
  let preferredMode: OsDeviceMode | null = null;
  try {
    const saved = window.localStorage.getItem(GUEST_MODE_KEY);
    if (saved === 'desktop' || saved === 'mobile') preferredMode = saved;
  } catch {
    // ignore
  }
  return {
    userId: 'guest',
    username: 'ゲスト',
    role: 'user',
    banned: false,
    banReason: '',
    warningCount: 0,
    preferredMode,
    workspaceJson: { appOrder: loadGuestAppOrder() },
    createdAt: now,
    lastLoginAt: now,
  };
}

export default function KaitoOsApp() {
  const [stage, setStage] = useState<Stage>('boot');
  const [stats, setStats] = useState<OsStats | null>(null);
  const [token, setToken] = useState('');
  const [user, setUser] = useState<OsUser | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [mode, setMode] = useState<OsDeviceMode>('desktop');
  const [wallpaperUrl, setWallpaperUrl] = useState(() => loadLocalWallpaper());

  const [storeApps, setStoreApps] = useState<OsStoreApp[]>([]);
  const [windows, setWindows] = useState<OsWindowState[]>([]);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [appOrder, setAppOrder] = useState<string[]>([]);
  const zCounterRef = useRef(10);
  const winSeqRef = useRef(0);
  const deepLinkRef = useRef<{ appId: string; id: string } | null>(null);

  useEffect(() => {
    fetchOsStats()
      .then((s) => setStats(s))
      .catch(() => {});

    const hash = window.location.hash;
    const pasteMatch = hash.match(/^#paste\/([A-Za-z0-9_-]+)/);
    const dropMatch = hash.match(/^#drop\/([A-Za-z0-9_-]+)/);
    if (pasteMatch) deepLinkRef.current = { appId: 'kaito-paste', id: pasteMatch[1] };
    else if (dropMatch) deepLinkRef.current = { appId: 'kaito-drop', id: dropMatch[1] };
  }, []);

  const visibleApps = useMemo(() => {
    const base = getVisibleAppsForRole(user?.role ?? 'user');
    if (user?.role === 'owner' || user?.role === 'admin') return base;
    const disabled = new Set(stats?.disabledApps || []);
    return disabled.size > 0 ? base.filter((a) => !disabled.has(a.id)) : base;
  }, [stats?.disabledApps, user?.role]);
  const installedCustomApps = useMemo(
    () => (isGuest ? [] : storeApps.filter((a) => Boolean(a.installedVersion))),
    [isGuest, storeApps],
  );

  const refreshStats = useCallback(async () => {
    try {
      const s = await fetchOsStats();
      setStats(s);
    } catch {
      // ignore
    }
  }, []);

  const refreshStoreApps = useCallback(async (tok = token) => {
    try {
      const list = await listStoreApps(tok, 'new', '');
      setStoreApps(list);
    } catch {
      // ignore fetch error
    }
  }, [token]);

  useEffect(() => {
    if (stage === 'os' && user) {
      void refreshStoreApps(token);
      if (deepLinkRef.current) {
        const target = deepLinkRef.current;
        deepLinkRef.current = null;
        openApp(target.appId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, user]);

  const handleBootDone = useCallback(() => {
    if (!isTermsAccepted()) setStage('terms');
    else setStage('auth');
  }, []);

  const handleAcceptTerms = useCallback(() => {
    acceptTerms();
    setStage('auth');
  }, []);

  const handleAuthenticated = useCallback((tok: string, nextUser: OsUser, totalUsers: number) => {
    setToken(tok);
    setUser(nextUser);
    setIsGuest(false);
    setAppOrder(Array.isArray(nextUser.workspaceJson?.appOrder) ? nextUser.workspaceJson.appOrder : []);
    setStats((prev) => ({
      totalUsers,
      totalApps: prev?.totalApps ?? 0,
      ownerClaimed: prev?.ownerClaimed ?? false,
      supabaseConfigured: prev?.supabaseConfigured,
    }));
    setWindows([]);
    setFocusedId(null);
    if (nextUser.preferredMode) {
      setMode(nextUser.preferredMode);
      setStage('os');
    } else {
      setStage('mode');
    }
  }, []);

  const handleGuestEnter = useCallback(() => {
    const guest = createGuestUser();
    setToken('');
    setUser(guest);
    setIsGuest(true);
    setAppOrder(Array.isArray(guest.workspaceJson?.appOrder) ? guest.workspaceJson.appOrder : []);
    setWindows([]);
    setFocusedId(null);
    if (guest.preferredMode) {
      setMode(guest.preferredMode);
      setStage('os');
    } else {
      setStage('mode');
    }
  }, []);

  const handleSelectMode = useCallback(
    (nextMode: OsDeviceMode) => {
      setMode(nextMode);
      setStage('os');
      setUser((prev) => (prev ? { ...prev, preferredMode: nextMode } : prev));
      if (isGuest) {
        try {
          window.localStorage.setItem(GUEST_MODE_KEY, nextMode);
        } catch {
          // ignore
        }
      } else if (token) {
        void saveWorkspace(token, nextMode).catch(() => {});
      }
    },
    [isGuest, token],
  );

  const handleLogout = useCallback(() => {
    if (!isGuest && token) {
      void logoutUser(token);
    }
    setToken('');
    setUser(null);
    setIsGuest(false);
    setWindows([]);
    setFocusedId(null);
    setStage('auth');
    fetchOsStats()
      .then((s) => setStats(s))
      .catch(() => {});
  }, [isGuest, token]);

  const handleAgeVerify = useCallback(() => {
    setUser((prev) => {
      if (!prev) return prev;
      const nextWs = { ...prev.workspaceJson, ageVerified: true };
      if (!isGuest && token) {
        void saveWorkspace(token, undefined, nextWs).catch(() => {});
      }
      return { ...prev, workspaceJson: nextWs };
    });
  }, [isGuest, token]);

  const orderedIds = useMemo(() => {
    const allIds = [
      ...visibleApps.map((a) => a.id),
      ...installedCustomApps.map((c) => `custom:${c.id}`),
    ];
    const allSet = new Set(allIds);
    const result = appOrder.filter((id) => allSet.has(id));
    for (const id of allIds) {
      if (!result.includes(id)) result.push(id);
    }
    return result;
  }, [appOrder, installedCustomApps, visibleApps]);

  const persistAppOrder = useCallback(
    (nextOrder: string[]) => {
      setAppOrder(nextOrder);
      setUser((prev) => {
        if (!prev) return prev;
        const nextWs = { ...prev.workspaceJson, appOrder: nextOrder };
        if (isGuest) {
          try {
            window.localStorage.setItem(GUEST_ORDER_KEY, JSON.stringify(nextOrder));
          } catch {
            // ignore
          }
        } else if (token) {
          void saveWorkspace(token, undefined, nextWs).catch(() => {});
        }
        return { ...prev, workspaceJson: nextWs };
      });
    },
    [isGuest, token],
  );

  const handleMoveAppOrder = useCallback(
    (fromId: string, toId: string) => {
      if (fromId === toId) return;
      const next = [...orderedIds];
      const fromIdx = next.indexOf(fromId);
      const toIdx = next.indexOf(toId);
      if (fromIdx < 0 || toIdx < 0) return;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      persistAppOrder(next);
    },
    [orderedIds, persistAppOrder],
  );

  const handleResetAppOrder = useCallback(() => {
    persistAppOrder([]);
  }, [persistAppOrder]);

  const openApp = useCallback(
    (appId: string, customApp?: OsStoreApp, forceNew = false) => {
      setWindows((prev) => {
        const sameAppWins = prev.filter((w) => w.appId === appId);
        const existing = sameAppWins[sameAppWins.length - 1];
        zCounterRef.current += 1;
        const z = zCounterRef.current;
        if (existing && !forceNew) {
          setFocusedId(existing.id);
          return prev.map((w) =>
            w.id === existing.id ? { ...w, minimized: false, z, customApp: customApp ?? w.customApp } : w,
          );
        }

        const def = visibleApps.find((a) => a.id === appId);
        const baseTitle = customApp?.name || def?.title || appId;
        const title = sameAppWins.length > 0 ? `${baseTitle} (${sameAppWins.length + 1})` : baseTitle;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const w = Math.min(def?.defaultW ?? 720, Math.max(320, vw - 48));
        const h = Math.min(def?.defaultH ?? 520, Math.max(280, vh - 88));
        const offset = (prev.length % 6) * 26;
        const x = Math.max(12, Math.min(vw - w - 12, Math.round((vw - w) / 2) + offset - 40));
        const y = Math.max(12, Math.min(vh - h - 60, Math.round((vh - h - 48) / 2) + offset - 30));

        winSeqRef.current += 1;
        const id = `win-${appId}-${winSeqRef.current}`;
        const nextWin: OsWindowState = {
          id,
          appId,
          title,
          x,
          y,
          w,
          h,
          z,
          minimized: false,
          maximized: false,
          customApp,
        };
        setFocusedId(id);
        return [...prev, nextWin];
      });
    },
    [visibleApps],
  );

  const duplicateWindow = useCallback(
    (win: OsWindowState) => {
      openApp(win.appId, win.customApp, true);
    },
    [openApp],
  );

  const focusWindow = useCallback((id: string) => {
    zCounterRef.current += 1;
    const z = zCounterRef.current;
    setFocusedId(id);
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: false, z } : w)));
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: true } : w)));
    setFocusedId((prev) => (prev === id ? null : prev));
  }, []);

  const maximizeWindow = useCallback((id: string) => {
    zCounterRef.current += 1;
    const z = zCounterRef.current;
    setFocusedId(id);
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, maximized: !w.maximized, z } : w)));
  }, []);

  const closeWindow = useCallback((id: string) => {
    setWindows((prev) => prev.filter((w) => w.id !== id));
    setFocusedId((prev) => (prev === id ? null : prev));
  }, []);

  const moveResizeWindow = useCallback((id: string, next: { x: number; y: number; w: number; h: number }) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, ...next } : w)));
  }, []);

  const handleSwitchService = useCallback(
    (svc: ActiveService) => {
      openApp(svc);
    },
    [openApp],
  );

  const renderWindowContent = useCallback(
    (win: OsWindowState): React.ReactNode => {
      if (win.appId.startsWith('custom:') && win.customApp) {
        const app = win.customApp;
        if (app.isAdult && !user?.workspaceJson?.ageVerified) {
          return (
            <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#0D0A0B] p-6 text-center">
              <p className="text-sm font-semibold text-[#FCA5A5]">成人向けコンテンツ（18+）の警告</p>
              <p className="max-w-sm text-xs text-[#A1A1AA]">
                このアプリには成人向け要素が含まれます。18歳以上の方のみ起動してください。
              </p>
              <button
                type="button"
                onClick={handleAgeVerify}
                className="h-9 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white cursor-pointer"
              >
                18歳以上です（表示する）
              </button>
            </div>
          );
        }
        return (
          <iframe
            title={app.name}
            sandbox="allow-scripts"
            srcDoc={app.code}
            className="h-full w-full border-0 bg-[#0b0b0f]"
          />
        );
      }

      switch (win.appId) {
        case 'kaito-tube':
          return <KaitoTubeApp activeApp="kaito-tube" onSwitchApp={handleSwitchService} />;
        case 'kaito-nico':
          return <KaitoNicoApp activeApp="kaito-nico" onSwitchApp={handleSwitchService} />;
        case 'iptv':
          return <IptvApp activeApp="iptv" onSwitchApp={handleSwitchService} />;
        case 'kaito-music':
          return <KaitoMusicApp activeApp="kaito-music" onSwitchApp={handleSwitchService} />;
        case 'kaito-abema':
          return <KaitoAbemaApp activeApp="kaito-abema" onSwitchApp={handleSwitchService} />;
        case 'kaito-downloader':
          return <KaitoDownloaderApp activeApp="kaito-downloader" onSwitchApp={handleSwitchService} />;
        case 'kaito-bili':
          return <BiliApp activeApp="kaito-bili" onSwitchApp={handleSwitchService} />;
        case 'kaito-instagram':
          return <InstagramApp activeApp="kaito-instagram" onSwitchApp={handleSwitchService} />;
        case 'kaito-line':
          return <LineApp activeApp="kaito-line" onSwitchApp={handleSwitchService} />;
        case 'kaito-unblock':
          return !isGasRuntime() ? (
            <UnblockApp activeApp="kaito-unblock" onSwitchApp={handleSwitchService} />
          ) : null;

        case 'kaito-search':
          return <KaitoSearchApp />;
        case 'kaito-tools':
          return <KaitoToolsApp />;
        case 'kaito-drop':
          return <KaitoDropApp token={token} />;
        case 'kaito-paste':
          return <KaitoPasteApp token={token} />;
        case 'kaito-games':
          return (
            <KaitoGamesApp
              onOpenBrowser={!isGasRuntime() ? () => openApp('kaito-unblock') : undefined}
            />
          );
        case 'kaito-mail':
          return <KaitoMailApp />;
        case 'kaito-short':
          return <KaitoShortApp token={token} />;
        case 'kaito-link':
          return isGuest ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#0A0A0E] p-6 text-center">
              <p className="text-xs text-[#A1A1AA]">プロフィールリンクページの作成にはログインが必要です。</p>
              <button
                type="button"
                onClick={handleLogout}
                className="h-9 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white cursor-pointer"
              >
                ログイン画面へ
              </button>
            </div>
          ) : (
            <KaitoLinkApp
              token={token}
              defaultSlug={user?.userId || 'user'}
              defaultName={user?.username || 'ユーザー'}
            />
          );
        case 'kaito-translate':
          return <KaitoTranslateApp />;
        case 'kaito-wiki':
          return <KaitoWikiApp />;
        case 'kaito-dict':
          return <KaitoDictApp />;
        case 'kaito-app':
          return user ? (
            <KaitoAppStore
              token={token}
              user={user}
              isGuest={isGuest}
              onRequireLogin={handleLogout}
              onChanged={() => void refreshStoreApps(token)}
              onLaunchCustomApp={(app) => openApp(`custom:${app.id}`, app)}
              onAgeVerify={handleAgeVerify}
            />
          ) : null;
        case 'kaito-studio':
          return (
            <KaitoStudioApp
              token={token}
              isGuest={isGuest}
              onRequireLogin={handleLogout}
              onPublished={() => void refreshStoreApps(token)}
            />
          );
        case 'kaito-settings':
          return user ? (
            <KaitoSettingsApp
              token={token}
              user={user}
              isGuest={isGuest}
              mode={mode}
              wallpaperUrl={wallpaperUrl}
              onChangeWallpaper={setWallpaperUrl}
              onChangeMode={handleSelectMode}
              onLogout={handleLogout}
            />
          ) : null;
        case 'kaito-owner':
          return user && !isGuest && user.role !== 'user' ? (
            <KaitoOwnerConsole
              token={token}
              user={user}
              onChanged={() => {
                void refreshStoreApps(token);
                void refreshStats();
              }}
            />
          ) : null;
        default:
          return null;
      }
    },
    [
      handleAgeVerify,
      handleLogout,
      handleSelectMode,
      handleSwitchService,
      isGuest,
      mode,
      openApp,
      refreshStats,
      refreshStoreApps,
      token,
      user,
      wallpaperUrl,
    ],
  );

  if (stage === 'boot') {
    return <BootScreen onComplete={handleBootDone} />;
  }
  if (stage === 'terms') {
    return <TermsGate onAccept={handleAcceptTerms} />;
  }
  if (stage === 'auth' || !user) {
    return (
      <AuthScreen
        initialStats={stats}
        onAuthenticated={handleAuthenticated}
        onGuestEnter={handleGuestEnter}
      />
    );
  }
  if (stage === 'mode') {
    return <ModePicker user={user} onSelect={handleSelectMode} />;
  }

  if (mode === 'mobile') {
    return (
      <MobileOS
        user={user}
        apps={visibleApps}
        installedCustomApps={installedCustomApps}
        orderedIds={orderedIds}
        windows={windows}
        activeWindowId={focusedId}
        wallpaperUrl={wallpaperUrl}
        onOpenApp={openApp}
        onDuplicateWindow={duplicateWindow}
        onMoveAppOrder={handleMoveAppOrder}
        onResetAppOrder={handleResetAppOrder}
        onGoHome={() => setFocusedId(null)}
        onFocusWindow={focusWindow}
        onCloseWindow={closeWindow}
        onSwitchToDesktop={() => handleSelectMode('desktop')}
        renderWindowContent={renderWindowContent}
      />
    );
  }

  return (
    <DesktopOS
      user={user}
      apps={visibleApps}
      installedCustomApps={installedCustomApps}
      orderedIds={orderedIds}
      windows={windows}
      focusedId={focusedId}
      wallpaperUrl={wallpaperUrl}
      onOpenApp={openApp}
      onDuplicateWindow={duplicateWindow}
      onMoveAppOrder={handleMoveAppOrder}
      onResetAppOrder={handleResetAppOrder}
      onFocusWindow={focusWindow}
      onMinimizeWindow={minimizeWindow}
      onMaximizeWindow={maximizeWindow}
      onCloseWindow={closeWindow}
      onMoveResizeWindow={moveResizeWindow}
      onSwitchToMobile={() => handleSelectMode('mobile')}
      onLogout={handleLogout}
      renderWindowContent={renderWindowContent}
    />
  );
}
