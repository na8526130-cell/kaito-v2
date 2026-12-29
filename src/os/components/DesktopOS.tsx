import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, ChevronRight, LogOut, Search, Settings, Smartphone } from 'lucide-react';
import { KaitoOsCrest, OsAppIcon } from '../AppIcons';
import { CATEGORY_LABELS, DESKTOP_PINNED_IDS, ROLE_LABELS } from '../registry';
import type { OsAppDefinition, OsStoreApp, OsUser, OsWindowState } from '../types';
import WindowFrame from './WindowFrame';

interface DesktopOSProps {
  user: OsUser;
  apps: OsAppDefinition[];
  installedCustomApps: OsStoreApp[];
  orderedIds: string[];
  windows: OsWindowState[];
  focusedId: string | null;
  wallpaperUrl: string;
  onOpenApp: (appId: string, customApp?: OsStoreApp, forceNew?: boolean) => void;
  onDuplicateWindow: (win: OsWindowState) => void;
  onMoveAppOrder: (fromId: string, toId: string) => void;
  onResetAppOrder: () => void;
  onFocusWindow: (id: string) => void;
  onMinimizeWindow: (id: string) => void;
  onMaximizeWindow: (id: string) => void;
  onCloseWindow: (id: string) => void;
  onMoveResizeWindow: (id: string, next: { x: number; y: number; w: number; h: number }) => void;
  onSwitchToMobile: () => void;
  onLogout: () => void;
  renderWindowContent: (win: OsWindowState) => React.ReactNode;
}

const LONG_PRESS_MS = 450;
const MOVE_CANCEL_PX = 10;

export default function DesktopOS({
  user,
  apps,
  installedCustomApps,
  orderedIds,
  windows,
  focusedId,
  wallpaperUrl,
  onOpenApp,
  onDuplicateWindow,
  onMoveAppOrder,
  onResetAppOrder,
  onFocusWindow,
  onMinimizeWindow,
  onMaximizeWindow,
  onCloseWindow,
  onMoveResizeWindow,
  onSwitchToMobile,
  onLogout,
  renderWindowContent,
}: DesktopOSProps) {
  const [editMode, setEditMode] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [startOpen, setStartOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCat, setMenuCat] = useState('all');
  const [clock, setClock] = useState(() => new Date());

  const pressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const pointerDragRef = useRef<{ fromId: string; lastTarget: string | null } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 10000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
    };
  }, []);

  const clearLongPress = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  const triggerEditMode = () => {
    setEditMode(true);
    setStartOpen(false);
    suppressClickRef.current = true;
    try {
      navigator.vibrate?.(18);
    } catch {
      // ignore unsupported vibrate API
    }
  };

  const handleDesktopPointerEnd = () => {
    clearLongPress();
    if (suppressClickRef.current) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
    }
  };

  const handleDesktopPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editMode) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    clearLongPress();
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      pressStartRef.current = null;
      triggerEditMode();
    }, LONG_PRESS_MS);
  };

  const handleDesktopPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pressStartRef.current || pressTimerRef.current === null) return;
    const dx = e.clientX - pressStartRef.current.x;
    const dy = e.clientY - pressStartRef.current.y;
    if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
      clearLongPress();
    }
  };

  const handleSlotPointerDown = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    if (!editMode) return;
    if ((e.target as HTMLElement).closest('button[data-arrow-btn="true"]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    pointerDragRef.current = { fromId: id, lastTarget: id };
    setDragId(id);
    setDragOverId(id);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore capture failures
    }
  };

  const handleSlotPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerDragRef.current) return;
    const fromId = pointerDragRef.current.fromId;
    const els = document.elementsFromPoint(e.clientX, e.clientY);
    let targetId: string | null = null;
    for (const el of els) {
      const slot = (el as HTMLElement).closest?.('[data-desktop-slot-id]') as HTMLElement | null;
      const sid = slot?.dataset.desktopSlotId;
      if (sid && sid !== fromId) {
        targetId = sid;
        break;
      }
    }
    if (targetId && targetId !== pointerDragRef.current.lastTarget) {
      pointerDragRef.current.lastTarget = targetId;
      setDragOverId(targetId);
      onMoveAppOrder(fromId, targetId);
    }
  };

  const handleSlotPointerEnd = () => {
    if (!pointerDragRef.current) return;
    pointerDragRef.current = null;
    setDragId(null);
    setDragOverId(null);
  };

  const filteredStartApps = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return apps.filter((a) => {
      if (menuCat !== 'all' && a.category !== menuCat) return false;
      if (!q) return true;
      return a.title.toLowerCase().includes(q) || a.description.toLowerCase().includes(q);
    });
  }, [apps, menuCat, menuSearch]);

  const timeStr = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}`;
  const dateStr = `${clock.getMonth() + 1}/${clock.getDate()}`;

  const defaultBg = wallpaperUrl || '/src/assets/images/kaito_os_wallpaper_desktop_1798531514326.jpg';

  const getMinSize = (win: OsWindowState) => {
    const def = apps.find((a) => a.id === win.appId);
    return { minW: def?.minW ?? 340, minH: def?.minH ?? 280 };
  };

  return (
    <div
      className="relative h-[100dvh] w-screen overflow-hidden bg-[#08080A] text-[#F4F4F5] select-none"
      style={{
        backgroundImage: `url('${defaultBg}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
      onClick={() => {
        if (startOpen) setStartOpen(false);
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-black/10" />

      {/* Floating Edit Mode Toolbar */}
      {editMode && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed top-3 left-1/2 z-[92] flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/20 bg-[#101018]/68 px-3 py-2 shadow-[0_16px_40px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-2xl backdrop-saturate-150"
        >
          <span className="text-xs font-medium text-white whitespace-nowrap">
            配置編集中
          </span>
          <span className="hidden sm:inline text-[11px] text-white/60 whitespace-nowrap">
            ドラッグまたは ← → で移動
          </span>
          <button
            type="button"
            onClick={onResetAppOrder}
            className="inline-flex h-7 items-center rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-medium text-[#FCA5A5] hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            リセット
          </button>
          <button
            type="button"
            onClick={() => setEditMode(false)}
            className="inline-flex h-7 items-center rounded-lg bg-[#DC2626] px-3 text-[11px] font-semibold text-white hover:bg-[#EF4444] cursor-pointer whitespace-nowrap"
          >
            完了
          </button>
        </div>
      )}

      {/* Desktop Icon Grid (long-press anywhere OR drag & drop to reorder) */}
      <div
        className={`kaito-os-no-callout absolute inset-x-0 top-0 bottom-12 overflow-y-auto p-4 sm:p-5 ${editMode ? 'pt-16 sm:pt-16' : ''}`}
        onPointerDown={handleDesktopPointerDown}
        onPointerMove={handleDesktopPointerMove}
        onPointerUp={handleDesktopPointerEnd}
        onPointerCancel={handleDesktopPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (editMode && e.target === e.currentTarget) {
            setEditMode(false);
          }
        }}
      >
        <div
          className="grid grid-flow-row grid-cols-[repeat(auto-fill,minmax(88px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2 max-w-[1380px]"
          onClick={(e) => {
            if (editMode && e.target === e.currentTarget) {
              setEditMode(false);
            }
          }}
        >
          {(() => {
            const byId = new Map<string, { kind: 'std'; app: OsAppDefinition } | { kind: 'custom'; app: OsStoreApp }>();
            for (const a of apps) byId.set(a.id, { kind: 'std', app: a });
            for (const c of installedCustomApps) byId.set(`custom:${c.id}`, { kind: 'custom', app: c });
            const entries = orderedIds
              .map((id) => ({ id, item: byId.get(id) }))
              .filter((e): e is { id: string; item: { kind: 'std'; app: OsAppDefinition } | { kind: 'custom'; app: OsStoreApp } } => Boolean(e.item));
            for (const [id, item] of byId.entries()) {
              if (!orderedIds.includes(id)) entries.push({ id, item });
            }
            return entries.map(({ id, item }, idx) => {
              const title = item.kind === 'std' ? item.app.title : item.app.name;
              const customApp = item.kind === 'custom' ? item.app : undefined;
              const isDragging = dragId === id;
              const isOver = dragOverId === id && dragId !== null && dragId !== id;
              return (
                <div
                  key={id}
                  data-desktop-slot-id={id}
                  draggable={!editMode}
                  onDragStart={(e) => {
                    if (editMode) return;
                    clearLongPress();
                    setDragId(id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', id);
                  }}
                  onDragOver={(e) => {
                    if (editMode) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverId !== id) setDragOverId(id);
                  }}
                  onDragLeave={() => {
                    if (dragOverId === id) setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    if (editMode) return;
                    e.preventDefault();
                    const from = dragId || e.dataTransfer.getData('text/plain');
                    if (from && from !== id) onMoveAppOrder(from, id);
                    setDragId(null);
                    setDragOverId(null);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setDragOverId(null);
                  }}
                  onPointerDown={(e) => handleSlotPointerDown(e, id)}
                  onPointerMove={handleSlotPointerMove}
                  onPointerUp={handleSlotPointerEnd}
                  onPointerCancel={handleSlotPointerEnd}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-colors ${
                    editMode
                      ? `touch-none cursor-grab active:cursor-grabbing ${
                          isDragging
                            ? 'scale-105 border-[#EF4444]/80 bg-[#DC2626]/25'
                            : isOver
                              ? 'border-white/45 bg-white/20'
                              : 'kaito-os-icon-jiggle border-white/18 bg-white/10 backdrop-blur-md'
                        }`
                      : isOver
                        ? 'border-[#DC2626] bg-[#DC2626]/20'
                        : isDragging
                          ? 'border-white/25 bg-white/10 opacity-50'
                          : 'border-transparent hover:bg-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onDoubleClick={(e) => {
                      if (editMode || suppressClickRef.current) return;
                      onOpenApp(id, customApp, e.shiftKey);
                    }}
                    onClick={(e) => {
                      if (editMode || suppressClickRef.current) {
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                      }
                      if (e.detail === 1 && (e.shiftKey || window.innerWidth < 1024)) {
                        onOpenApp(id, customApp, e.shiftKey);
                      }
                    }}
                    title="ダブルクリックで起動 / 長押しまたはドラッグで配置変更 / Shift+クリックで複数タブ"
                    className="group flex w-full flex-col items-center gap-1.5 outline-none cursor-pointer"
                  >
                    <OsAppIcon appId={id} size={46} customIcon={customApp?.icon} />
                    <span className="w-full truncate text-[11px] font-medium text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                      {title}
                    </span>
                  </button>
                  {editMode && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        data-arrow-btn="true"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveAppOrder(id, entries[idx - 1].id);
                        }}
                        aria-label="左へ移動"
                        className="flex h-6 w-7 items-center justify-center rounded bg-black/60 text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        data-arrow-btn="true"
                        disabled={idx === entries.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveAppOrder(id, entries[idx + 1].id);
                        }}
                        aria-label="右へ移動"
                        className="flex h-6 w-7 items-center justify-center rounded bg-black/60 text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </div>
      </div>

      {/* Multi-window Stack (minimized windows stay mounted for continuous kaito-music playback) */}
      {windows.map((win) => {
        const { minW, minH } = getMinSize(win);
        return (
          <WindowFrame
            key={win.id}
            win={win}
            isFocused={focusedId === win.id && !win.minimized}
            minW={minW}
            minH={minH}
            onFocus={() => onFocusWindow(win.id)}
            onMinimize={() => onMinimizeWindow(win.id)}
            onMaximize={() => onMaximizeWindow(win.id)}
            onClose={() => onCloseWindow(win.id)}
            onDuplicate={() => onDuplicateWindow(win)}
            onMoveResize={(next) => onMoveResizeWindow(win.id, next)}
          >
            {renderWindowContent(win)}
          </WindowFrame>
        );
      })}

      {/* Start Menu */}
      {startOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-14 left-3 z-[90] flex w-[min(94vw,540px)] max-h-[min(78dvh,580px)] flex-col overflow-hidden rounded-2xl border border-white/18 bg-[#101018]/66 shadow-[0_24px_64px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl backdrop-saturate-150"
        >
          <div className="border-b border-white/[0.08] p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
              <input
                type="text"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="アプリを検索..."
                className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] pl-9 pr-3 text-sm text-white placeholder-[#52525B] outline-none focus:border-[#DC2626]"
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-1">
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMenuCat(k)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    menuCat === k
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {filteredStartApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    onOpenApp(app.id);
                    setStartOpen(false);
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-lg p-2.5 text-center transition-colors hover:bg-white/[0.08] cursor-pointer"
                >
                  <OsAppIcon appId={app.id} size={38} />
                  <span className="w-full truncate text-[11px] font-medium text-[#E4E4E7]">
                    {app.title}
                  </span>
                </button>
              ))}
              {menuCat === 'all' &&
                installedCustomApps
                  .filter((a) => !menuSearch.trim() || a.name.toLowerCase().includes(menuSearch.trim().toLowerCase()))
                  .map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        onOpenApp(`custom:${app.id}`, app);
                        setStartOpen(false);
                      }}
                      className="flex flex-col items-center gap-1.5 rounded-lg p-2.5 text-center transition-colors hover:bg-white/[0.08] cursor-pointer"
                    >
                      <OsAppIcon appId={`custom:${app.id}`} size={38} customIcon={app.icon} />
                      <span className="w-full truncate text-[11px] font-medium text-[#E4E4E7]">
                        {app.name}
                      </span>
                    </button>
                  ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-white/12 bg-[#0B0B12]/52 px-4 py-3">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">{user.username}</div>
              <div className="text-[11px] text-[#71717A]">
                {user.userId} · {ROLE_LABELS[user.role]}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditMode(true);
                  setStartOpen(false);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-[11px] font-medium text-[#D4D4D8] hover:bg-white/10 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                配置編集
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenApp('kaito-settings');
                  setStartOpen(false);
                }}
                aria-label="設定"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onSwitchToMobile}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[11px] font-medium text-[#D4D4D8] hover:bg-white/10 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Smartphone className="h-3.5 w-3.5" />
                スマホ版
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="ログアウト"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#DC2626] hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Taskbar */}
      <footer className="fixed inset-x-0 bottom-0 z-[95] flex h-12 items-center justify-between gap-2 border-t border-white/16 bg-[#0B0B12]/52 px-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl backdrop-saturate-150">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setStartOpen((v) => !v);
            }}
            aria-label="スタートメニュー"
            className={`flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              startOpen ? 'bg-[#DC2626] text-white' : 'text-white hover:bg-white/10'
            }`}
          >
            <KaitoOsCrest size={22} />
            <span className="hidden sm:inline font-display">kaito-os</span>
          </button>

          <div className="mx-1 h-5 w-px shrink-0 bg-white/10" />

          {/* Pinned quick launch icons */}
          {DESKTOP_PINNED_IDS.filter((id) => apps.some((a) => a.id === id)).map((id) => {
            const isOpen = windows.some((w) => w.appId === id);
            const app = apps.find((a) => a.id === id)!;
            return (
              <button
                key={`pin-${id}`}
                type="button"
                title={`${app.title}（Shift+クリックで複数タブ）`}
                onClick={(e) => onOpenApp(id, undefined, e.shiftKey)}
                className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  isOpen ? 'bg-white/10' : 'hover:bg-white/[0.08]'
                }`}
              >
                <OsAppIcon appId={id} size={24} />
                {isOpen && <span className="absolute bottom-0.5 h-[2px] w-3 rounded-full bg-[#DC2626]" />}
              </button>
            );
          })}

          {windows.length > 0 && <div className="mx-1 h-5 w-px shrink-0 bg-white/10" />}

          {/* Active window tabs */}
          {windows.map((w) => {
            const active = focusedId === w.id && !w.minimized;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => (active ? onMinimizeWindow(w.id) : onFocusWindow(w.id))}
                className={`flex h-9 max-w-[150px] shrink-0 items-center gap-2 rounded-lg border px-2.5 text-xs transition-colors cursor-pointer ${
                  active
                    ? 'border-[#DC2626]/50 bg-[#DC2626]/15 text-white font-semibold'
                    : 'border-white/[0.06] bg-white/[0.04] text-[#A1A1AA] hover:bg-white/10 hover:text-white'
                }`}
              >
                <OsAppIcon appId={w.appId} size={16} customIcon={w.customApp?.icon} />
                <span className="truncate">{w.title}</span>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2 pr-1">
          <button
            type="button"
            onClick={onSwitchToMobile}
            title="スマホ版に切り替え"
            className="hidden md:flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Smartphone className="h-4 w-4" />
          </button>
          <div className="text-right leading-tight tabular-nums">
            <div className="text-xs font-semibold text-white">{timeStr}</div>
            <div className="text-[10px] text-[#71717A]">{dateStr}</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
