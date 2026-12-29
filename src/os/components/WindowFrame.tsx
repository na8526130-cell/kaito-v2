import React, { useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, PictureInPicture2, Plus, X } from 'lucide-react';
import { OsAppIcon } from '../AppIcons';
import type { OsWindowState } from '../types';

type ResizeMode =
  | 'move'
  | 'resize-n'
  | 'resize-s'
  | 'resize-e'
  | 'resize-w'
  | 'resize-ne'
  | 'resize-nw'
  | 'resize-se'
  | 'resize-sw';

interface WindowFrameProps {
  win: OsWindowState;
  isFocused: boolean;
  onFocus: () => void;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
  onDuplicate?: () => void;
  onMoveResize: (next: { x: number; y: number; w: number; h: number }) => void;
  minW: number;
  minH: number;
  children: React.ReactNode;
}

export default function WindowFrame({
  win,
  isFocused,
  onFocus,
  onMinimize,
  onMaximize,
  onClose,
  onDuplicate,
  onMoveResize,
  minW,
  minH,
  children,
}: WindowFrameProps) {
  const dragRef = useRef<{
    mode: ResizeMode;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);
  const [interacting, setInteracting] = useState(false);

  const effectiveMinW = Math.min(minW, 280);
  const effectiveMinH = Math.min(minH, 200);

  const startPointer = (e: React.PointerEvent, mode: ResizeMode) => {
    if (win.maximized || e.button !== 0) return;
    e.stopPropagation();
    onFocus();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      origW: win.w,
      origH: win.h,
    };
    setInteracting(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const vw = window.innerWidth;
    const vh = window.innerHeight - 48; // leave taskbar space

    if (d.mode === 'move') {
      const x = Math.min(Math.max(d.origX + dx, -d.origW + 100), vw - 80);
      const y = Math.min(Math.max(d.origY + dy, 0), Math.max(0, vh - 36));
      onMoveResize({ x, y, w: d.origW, h: d.origH });
      return;
    }

    let nextX = d.origX;
    let nextY = d.origY;
    let nextW = d.origW;
    let nextH = d.origH;

    if (d.mode.includes('e')) {
      nextW = Math.max(effectiveMinW, Math.min(d.origW + dx, vw + 120));
    }
    if (d.mode.includes('s')) {
      nextH = Math.max(effectiveMinH, Math.min(d.origH + dy, vh + 120));
    }
    if (d.mode.includes('w')) {
      const proposedW = d.origW - dx;
      const clampedW = Math.max(effectiveMinW, proposedW);
      nextX = d.origX + (d.origW - clampedW);
      nextW = clampedW;
    }
    if (d.mode.includes('n')) {
      const maxTop = Math.max(0, d.origY + d.origH - effectiveMinH);
      const clampedY = Math.min(Math.max(0, d.origY + dy), maxTop);
      nextH = d.origH + (d.origY - clampedY);
      nextY = clampedY;
    }

    onMoveResize({ x: nextX, y: nextY, w: nextW, h: nextH });
  };

  const endPointer = () => {
    dragRef.current = null;
    setInteracting(false);
  };

  const style: React.CSSProperties = win.minimized
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        width: win.w,
        height: win.h,
        zIndex: -1,
        opacity: 0,
        visibility: 'hidden',
        pointerEvents: 'none',
        display: 'flex',
      }
    : win.maximized
      ? {
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: 'calc(100dvh - 48px)',
          zIndex: win.z,
          display: 'flex',
        }
      : {
          position: 'fixed',
          top: win.y,
          left: win.x,
          width: win.w,
          height: win.h,
          zIndex: win.z,
          display: 'flex',
        };

  const snapMiniWindow = () => {
    const w = Math.max(effectiveMinW, Math.min(420, window.innerWidth - 24));
    const h = Math.max(effectiveMinH, Math.min(280, window.innerHeight - 80));
    if (win.maximized) onMaximize();
    onMoveResize({
      x: Math.max(12, window.innerWidth - w - 16),
      y: Math.max(12, window.innerHeight - h - 64),
      w,
      h,
    });
    onFocus();
  };

  return (
    <div
      style={style}
      onMouseDown={onFocus}
      className={`flex-col overflow-hidden bg-[#0E0E14]/70 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_26px_70px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.18)] ${
        win.maximized ? 'rounded-none border-b border-white/15' : 'rounded-2xl border'
      } ${isFocused ? 'border-[#EF4444]/50' : 'border-white/16'}`}
    >
      {/* Frosted Titlebar */}
      <div
        onPointerDown={(e) => startPointer(e, 'move')}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onDoubleClick={onMaximize}
        className={`flex h-10 shrink-0 items-center justify-between gap-2 border-b px-3 select-none touch-none ${
          isFocused
            ? 'border-white/14 bg-[#16161F]/62 text-white'
            : 'border-white/[0.08] bg-[#101018]/48 text-[#B4B4BD]'
        } ${win.maximized ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <OsAppIcon appId={win.appId} size={18} customIcon={win.customApp?.icon} />
          <span className="truncate text-xs font-semibold tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
            {win.title}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-0.5" onPointerDown={(e) => e.stopPropagation()}>
          {onDuplicate && (
            <button
              type="button"
              onClick={onDuplicate}
              aria-label="新しいタブで開く"
              title="同じアプリをもう1つ開く"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#C4C4CC] hover:bg-white/14 hover:text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={snapMiniWindow}
            aria-label="小窓モード"
            title="右下に小窓表示（ながら視聴）"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#C4C4CC] hover:bg-white/14 hover:text-white cursor-pointer"
          >
            <PictureInPicture2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onMinimize}
            aria-label="最小化"
            title="最小化（音声・動画は再生継続）"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#C4C4CC] hover:bg-white/14 hover:text-white cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onMaximize}
            aria-label={win.maximized ? '元に戻す' : '最大化'}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#C4C4CC] hover:bg-white/14 hover:text-white cursor-pointer"
          >
            {win.maximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#C4C4CC] hover:bg-[#DC2626] hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* App viewport (outer transform keeps fixed-position overlays inside the window; inner box enables scrolling for tall apps) */}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-[#0A0A10]/68 [transform:translateZ(0)]">
        <div className="h-full w-full overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch]">
          {children}
        </div>
        {interacting && <div className="fixed inset-0 z-50 cursor-grabbing" />}
      </div>

      {/* 8-direction free resize handles (N/S/E/W + NE/NW/SE/SW) */}
      {!win.maximized && (
        <>
          <div
            onPointerDown={(e) => startPointer(e, 'resize-n')}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            className="absolute left-3 right-3 top-0 z-20 h-1.5 cursor-ns-resize touch-none"
          />
          <div
            onPointerDown={(e) => startPointer(e, 'resize-s')}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            className="absolute left-3 right-3 bottom-0 z-20 h-2 cursor-ns-resize touch-none"
          />
          <div
            onPointerDown={(e) => startPointer(e, 'resize-w')}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            className="absolute left-0 top-3 bottom-3 z-20 w-2 cursor-ew-resize touch-none"
          />
          <div
            onPointerDown={(e) => startPointer(e, 'resize-e')}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            className="absolute right-0 top-3 bottom-3 z-20 w-2 cursor-ew-resize touch-none"
          />
          <div
            onPointerDown={(e) => startPointer(e, 'resize-nw')}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            className="absolute left-0 top-0 z-30 h-4 w-4 cursor-nwse-resize touch-none"
          />
          <div
            onPointerDown={(e) => startPointer(e, 'resize-ne')}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            className="absolute right-0 top-0 z-30 h-4 w-4 cursor-nesw-resize touch-none"
          />
          <div
            onPointerDown={(e) => startPointer(e, 'resize-sw')}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            className="absolute left-0 bottom-0 z-30 h-4 w-4 cursor-nesw-resize touch-none"
          />
          <div
            onPointerDown={(e) => startPointer(e, 'resize-se')}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            title="ドラッグしてサイズ変更"
            className="absolute right-0 bottom-0 z-30 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1 touch-none"
          >
            <span className="h-2.5 w-2.5 border-r-2 border-b-2 border-white/35 rounded-br-[2px]" />
          </div>
        </>
      )}
    </div>
  );
}
