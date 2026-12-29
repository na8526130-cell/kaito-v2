import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Grid3X3, Home, Monitor, Plus, X } from 'lucide-react';
import { OsAppIcon } from '../AppIcons';
import type { OsAppDefinition, OsStoreApp, OsUser, OsWindowState } from '../types';

interface MobileOSProps {
  user: OsUser;
  apps: OsAppDefinition[];
  installedCustomApps: OsStoreApp[];
  orderedIds: string[];
  windows: OsWindowState[];
  activeWindowId: string | null;
  wallpaperUrl: string;
  onOpenApp: (appId: string, customApp?: OsStoreApp, forceNew?: boolean) => void;
  onDuplicateWindow: (win: OsWindowState) => void;
  onMoveAppOrder: (fromId: string, toId: string) => void;
  onResetAppOrder: () => void;
  onGoHome: () => void;
  onFocusWindow: (id: string) => void;
  onCloseWindow: (id: string) => void;
  onSwitchToDesktop: () => void;
  renderWindowContent: (win: OsWindowState) => React.ReactNode;
}

const MOBILE_DOCK_IDS = ['kaito-tube', 'kaito-music', 'kaito-line', 'kaito-search'];
const LONG_PRESS_MS = 450;
const MOVE_CANCEL_PX = 10;

export default function MobileOS({
  apps,
  installedCustomApps,
  orderedIds,
  windows,
  activeWindowId,
  wallpaperUrl,
  onOpenApp,
  onDuplicateWindow,
  onMoveAppOrder,
  onResetAppOrder,
  onGoHome,
  onFocusWindow,
  onCloseWindow,
  onSwitchToDesktop,
  renderWindowContent,
}: MobileOSProps) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [clock, setClock] = useState(() => new Date());

  const pressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const draggingRef = useRef<{ fromId: string; lastTarget: string | null } | null>(null);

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
    suppressClickRef.current = true;
    try {
      navigator.vibrate?.(18);
    } catch {
      // ignore unsupported vibrate API
    }
  };

  const handleHomePointerEnd = () => {
    clearLongPress();
    if (suppressClickRef.current) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
    }
  };

  const handleHomePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editMode) return;
    if ((e.target as HTMLElement).closest('[data-edit-ignore="true"]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    clearLongPress();
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      pressStartRef.current = null;
      triggerEditMode();
    }, LONG_PRESS_MS);
  };

  const handleHomePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pressStartRef.current || pressTimerRef.current === null) return;
    const dx = e.clientX - pressStartRef.current.x;
    const dy = e.clientY - pressStartRef.current.y;
    if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
      clearLongPress();
    }
  };

  const handleIconPointerDown = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    if (!editMode) return;
    if ((e.target as HTMLElement).closest('button[data-arrow-btn="true"]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    draggingRef.current = { fromId: id, lastTarget: id };
    setDragId(id);
    setDragOverId(id);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore capture failures
    }
  };

  const handleIconPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const fromId = draggingRef.current.fromId;
    const els = document.elementsFromPoint(e.clientX, e.clientY);
    let targetId: string | null = null;
    for (const el of els) {
      const slot = (el as HTMLElement).closest?.('[data-mobile-slot-id]') as HTMLElement | null;
      const sid = slot?.dataset.mobileSlotId;
      if (sid && sid !== fromId) {
        targetId = sid;
        break;
      }
    }
    if (targetId && targetId !== draggingRef.current.lastTarget) {
      draggingRef.current.lastTarget = targetId;
      setDragOverId(targetId);
      onMoveAppOrder(fromId, targetId);
    }
  };

  const handleIconPointerEnd = () => {
    if (!draggingRef.current) return;
    draggingRef.current = null;
    setDragId(null);
    setDragOverId(null);
  };

  const bg = wallpaperUrl || '/src/assets/images/kaito_os_wallpaper_mobile_1798531514420.jpg';
  const timeStr = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}`;
  const activeWin = windows.find((w) => w.id === activeWindowId) || null;
  const dockApps = MOBILE_DOCK_IDS.map((id) => apps.find((a) => a.id === id)).filter(Boolean) as OsAppDefinition[];

  return (
    <div
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#08080A] text-white"
      style={{
        backgroundImage: `url('${bg}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-black/14" />

      {/* Home Screen (visible when no app is active) */}
      <div
        className={`kaito-os-no-callout relative z-10 flex flex-1 flex-col min-h-0 ${activeWin ? 'hidden' : 'flex'}`}
        onPointerDown={handleHomePointerDown}
        onPointerMove={handleHomePointerMove}
        onPointerUp={handleHomePointerEnd}
        onPointerCancel={handleHomePointerEnd}
        onContextMenu={(e) => {
          if (!activeWin) e.preventDefault();
        }}
      >
        <div
          data-edit-ignore="true"
          className="flex h-12 shrink-0 items-center justify-between gap-2 px-4"
        >
          {editMode ? (
            <span className="inline-flex h-7 items-center rounded-lg border border-white/20 bg-[#101018]/60 px-2.5 text-[11px] font-medium text-white/95 backdrop-blur-xl">
              配置編集中
            </span>
          ) : (
            <span className="text-sm font-semibold tabular-nums text-white/95">{timeStr}</span>
          )}
          <div className="flex items-center gap-1.5">
            {editMode && (
              <button
                type="button"
                onClick={onResetAppOrder}
                className="inline-flex h-8 items-center rounded-lg border border-white/15 bg-[#101018]/55 px-2.5 text-[11px] font-medium text-[#FCA5A5] backdrop-blur-xl cursor-pointer"
              >
                リセット
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium backdrop-blur-xl cursor-pointer ${
                editMode
                  ? 'border-[#EF4444]/60 bg-[#DC2626]/90 text-white'
                  : 'border-white/15 bg-[#101018]/50 text-white'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {editMode ? '完了' : '配置'}
            </button>
            <button
              type="button"
              onClick={onSwitchToDesktop}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-[#101018]/50 px-2.5 text-xs font-medium text-white backdrop-blur-xl cursor-pointer"
            >
              <Monitor className="h-3.5 w-3.5" />
              PC版
            </button>
          </div>
        </div>

        <div
          className="flex-1 overflow-y-auto px-4 pt-3 pb-24"
          onClick={(e) => {
            if (editMode && e.target === e.currentTarget) {
              setEditMode(false);
            }
          }}
        >
          {editMode && (
            <p
              data-edit-ignore="true"
              className="mb-3 rounded-xl border border-white/14 bg-[#101018]/50 px-3 py-1.5 text-center text-[11px] text-white/85 backdrop-blur-xl"
            >
              アイコンをドラッグ、または ← → ボタンで並び替え
            </p>
          )}
          <div
            className="grid grid-cols-4 gap-x-2 gap-y-5"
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
                    data-mobile-slot-id={id}
                    onPointerDown={(e) => handleIconPointerDown(e, id)}
                    onPointerMove={handleIconPointerMove}
                    onPointerUp={handleIconPointerEnd}
                    onPointerCancel={handleIconPointerEnd}
                    className={`flex flex-col items-center gap-1 rounded-xl p-1 transition-colors ${
                      editMode
                        ? `touch-none cursor-grab active:cursor-grabbing ${
                            isDragging
                              ? 'scale-105 bg-[#DC2626]/25 ring-2 ring-[#EF4444]/80'
                              : isOver
                                ? 'bg-white/20 ring-1 ring-white/40'
                                : 'kaito-os-icon-jiggle bg-white/10 ring-1 ring-white/18 backdrop-blur-md'
                          }`
                        : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        if (suppressClickRef.current) {
                          e.preventDefault();
                          e.stopPropagation();
                          return;
                        }
                        if (!editMode) onOpenApp(id, customApp);
                      }}
                      className="flex w-full flex-col items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                    >
                      <OsAppIcon appId={id} size={50} customIcon={customApp?.icon} />
                      <span className="w-full truncate text-center text-[11px] font-medium text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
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

        {/* Running background media quick-return bar */}
        {(() => {
          const mediaIds = new Set(['kaito-tube', 'kaito-music', 'kaito-nico', 'kaito-abema', 'kaito-bili', 'iptv', 'kaito-instagram']);
          const bgMedia = windows.find((w) => mediaIds.has(w.appId));
          if (!bgMedia) return null;
          return (
            <button
              type="button"
              data-edit-ignore="true"
              onClick={() => onFocusWindow(bgMedia.id)}
              className="fixed inset-x-3 bottom-[80px] z-20 flex h-10 items-center justify-between gap-2 rounded-xl border border-[#EF4444]/45 bg-[#161016]/58 px-3 text-left text-xs text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl backdrop-saturate-150 cursor-pointer"
            >
              <div className="flex min-w-0 items-center gap-2">
                <OsAppIcon appId={bgMedia.appId} size={22} />
                <span className="truncate font-medium">{bgMedia.title} が起動中</span>
              </div>
              <span className="shrink-0 text-[11px] font-semibold text-[#FCA5A5]">開く</span>
            </button>
          );
        })()}

        {/* Fixed bottom dock (<= 15% height) */}
        <div
          data-edit-ignore="true"
          className="fixed inset-x-3 bottom-3 z-20 flex h-[68px] items-center justify-around rounded-2xl border border-white/18 bg-[#101018]/50 px-2 shadow-[0_12px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-2xl backdrop-saturate-150"
        >
          {dockApps.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => onOpenApp(app.id)}
              aria-label={app.title}
              className="flex h-12 w-12 items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <OsAppIcon appId={app.id} size={46} />
            </button>
          ))}
        </div>
      </div>

      {/* Mounted Running Apps (kept alive with visibility:hidden so video/audio keep playing) */}
      {windows.map((win) => {
        const isCurrent = win.id === activeWindowId;
        return (
          <div
            key={win.id}
            style={
              isCurrent
                ? undefined
                : { opacity: 0, visibility: 'hidden', pointerEvents: 'none', zIndex: -1 }
            }
            className="fixed inset-0 z-30 flex flex-col bg-[#0A0A0D]"
          >
            <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#111115] px-2">
              <button
                type="button"
                onClick={onGoHome}
                className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#E4E4E7] hover:bg-white/10 cursor-pointer"
              >
                <Home className="h-4 w-4 text-[#DC2626]" />
                ホーム
              </button>
              <span className="truncate text-xs font-semibold text-white">{win.title}</span>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onDuplicateWindow(win)}
                  aria-label="新しいタブで開く"
                  title="同じアプリをもう1つ開く"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSwitcherOpen(true)}
                  aria-label="アプリ切替"
                  className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#A1A1AA] hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <Grid3X3 className="h-4 w-4" />
                  {windows.length}
                </button>
              </div>
            </div>
            <div className="relative flex-1 min-h-0 overflow-hidden [transform:translateZ(0)]">
              <div className="h-full w-full overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch]">
                {renderWindowContent(win)}
              </div>
            </div>
          </div>
        );
      })}

      {/* Mobile App Switcher Sheet */}
      {switcherOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/65 backdrop-blur-sm"
          onClick={() => setSwitcherOpen(false)}
        >
          <div
            className="max-h-[70dvh] rounded-t-3xl border-t border-white/20 bg-[#101018]/72 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl backdrop-saturate-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-white">起動中のアプリ</span>
              <button
                type="button"
                onClick={() => setSwitcherOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 overflow-y-auto max-h-[50dvh]">
              {windows.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#19191F] px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onFocusWindow(w.id);
                      setSwitcherOpen(false);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                  >
                    <OsAppIcon appId={w.appId} size={32} customIcon={w.customApp?.icon} />
                    <span className="truncate text-sm font-medium text-white">{w.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCloseWindow(w.id)}
                    aria-label="終了"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#DC2626] hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
