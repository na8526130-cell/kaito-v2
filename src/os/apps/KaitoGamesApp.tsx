import React, { useEffect, useState } from 'react';
import { ExternalLink, Gamepad2, Globe, RotateCcw } from 'lucide-react';
import { isGasRuntime } from '../../utils/runtime';

interface KaitoGamesAppProps {
  onOpenBrowser?: () => void;
}

const MATHLESSONS_URL = 'https://mathlessons.b-cdn.net';

function MiniSnakeGame() {
  const SIZE = 14;
  const [snake, setSnake] = useState<Array<[number, number]>>([[7, 7], [6, 7], [5, 7]]);
  const [dir, setDir] = useState<[number, number]>([1, 0]);
  const [food, setFood] = useState<[number, number]>([10, 7]);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);

  const reset = () => {
    setSnake([[7, 7], [6, 7], [5, 7]]);
    setDir([1, 0]);
    setFood([10, 7]);
    setScore(0);
    setOver(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' && dir[1] !== 1) setDir([0, -1]);
      if (e.key === 'ArrowDown' && dir[1] !== -1) setDir([0, 1]);
      if (e.key === 'ArrowLeft' && dir[0] !== 1) setDir([-1, 0]);
      if (e.key === 'ArrowRight' && dir[0] !== -1) setDir([1, 0]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dir]);

  useEffect(() => {
    if (over) return;
    const id = window.setInterval(() => {
      setSnake((prev) => {
        const [hx, hy] = prev[0];
        const nx = (hx + dir[0] + SIZE) % SIZE;
        const ny = (hy + dir[1] + SIZE) % SIZE;
        if (prev.some(([x, y]) => x === nx && y === ny)) {
          setOver(true);
          return prev;
        }
        const next: Array<[number, number]> = [[nx, ny], ...prev];
        if (nx === food[0] && ny === food[1]) {
          setScore((s) => s + 10);
          setFood([Math.floor(Math.random() * SIZE), Math.floor(Math.random() * SIZE)]);
        } else {
          next.pop();
        }
        return next;
      });
    }, 150);
    return () => window.clearInterval(id);
  }, [dir, food, over]);

  return (
    <div className="flex flex-col items-center justify-center p-4">
      <div className="mb-3 flex w-full max-w-[308px] items-center justify-between text-xs">
        <span className="font-semibold text-white tabular-nums">スコア: {score}</span>
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-7 items-center gap-1 rounded border border-white/15 px-2.5 text-[11px] text-[#D4D4D8] hover:bg-white/10 cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          リスタート
        </button>
      </div>
      <div
        className="grid rounded-xl border border-white/15 bg-[#09090C] p-1"
        style={{ gridTemplateColumns: `repeat(${SIZE}, 20px)`, gap: 1 }}
      >
        {Array.from({ length: SIZE * SIZE }).map((_, idx) => {
          const x = idx % SIZE;
          const y = Math.floor(idx / SIZE);
          const isHead = snake[0][0] === x && snake[0][1] === y;
          const isBody = !isHead && snake.some(([sx, sy]) => sx === x && sy === y);
          const isFood = food[0] === x && food[1] === y;
          return (
            <div
              key={idx}
              className="h-5 w-5 rounded-[3px]"
              style={{
                backgroundColor: isHead
                  ? '#EF4444'
                  : isBody
                    ? '#991B1B'
                    : isFood
                      ? '#F4F4F5'
                      : '#141419',
              }}
            />
          );
        })}
      </div>
      {over && <p className="mt-2 text-xs font-semibold text-[#FCA5A5]">ゲームオーバー</p>}
      <div className="mt-3 grid grid-cols-3 gap-1.5 sm:hidden">
        <div />
        <button type="button" onClick={() => dir[1] !== 1 && setDir([0, -1])} className="h-10 w-12 rounded-lg bg-[#1A1A22] text-sm text-white">↑</button>
        <div />
        <button type="button" onClick={() => dir[0] !== 1 && setDir([-1, 0])} className="h-10 w-12 rounded-lg bg-[#1A1A22] text-sm text-white">←</button>
        <button type="button" onClick={() => dir[1] !== -1 && setDir([0, 1])} className="h-10 w-12 rounded-lg bg-[#1A1A22] text-sm text-white">↓</button>
        <button type="button" onClick={() => dir[0] !== -1 && setDir([1, 0])} className="h-10 w-12 rounded-lg bg-[#1A1A22] text-sm text-white">→</button>
      </div>
      <p className="mt-2 text-[11px] text-[#71717A]">矢印キーで操作できます</p>
    </div>
  );
}

export default function KaitoGamesApp({ onOpenBrowser }: KaitoGamesAppProps) {
  const isGas = isGasRuntime();
  const [mode, setMode] = useState<'portal' | 'snake'>('portal');
  const [targetUrl, setTargetUrl] = useState(MATHLESSONS_URL);
  const [customUrl, setCustomUrl] = useState('');
  const [useProxy, setUseProxy] = useState(!isGas);
  const [reloadSeq, setReloadSeq] = useState(0);

  const frameSrc =
    useProxy && !isGas
      ? `/scramjet/?url=${encodeURIComponent(targetUrl)}&fallback=${encodeURIComponent(targetUrl)}&title=${encodeURIComponent('mathlessons')}&_v=${reloadSeq}`
      : targetUrl;

  return (
    <div className="flex h-full flex-col bg-[#0A0A0E] text-[#F4F4F5]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#101015] px-3 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMode('portal')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium cursor-pointer ${
              mode === 'portal' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:bg-white/[0.08]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            mathlessons
          </button>
          <button
            type="button"
            onClick={() => setMode('snake')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium cursor-pointer ${
              mode === 'snake' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:bg-white/[0.08]'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            ミニゲーム
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {!isGas && (
            <button
              type="button"
              onClick={() => {
                setUseProxy((v) => !v);
                setReloadSeq((n) => n + 1);
              }}
              className={`inline-flex h-8 items-center rounded-lg border px-2.5 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                useProxy
                  ? 'border-[#DC2626]/60 bg-[#DC2626]/20 text-[#FCA5A5]'
                  : 'border-white/15 text-[#A1A1AA] hover:bg-white/10 hover:text-white'
              }`}
              title="プロキシ経由（Scramjet）と直接接続を切り替え"
            >
              {useProxy ? 'プロキシ: ON' : 'プロキシ: OFF'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setReloadSeq((n) => n + 1)}
            aria-label="再読み込み"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-[#E4E4E7] hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          {!isGas && onOpenBrowser && (
            <button
              type="button"
              onClick={onOpenBrowser}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 px-2.5 text-[11px] font-medium text-[#E4E4E7] hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              kaitoブラウザ
            </button>
          )}
          <a
            href={targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-[11px] text-[#A1A1AA] hover:bg-white/10 hover:text-white whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            別タブ
          </a>
        </div>
      </div>

      {mode === 'portal' ? (
        <div className="flex flex-1 flex-col min-h-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const next = customUrl.trim();
              if (!next) return;
              const normalized = /^https?:\/\//i.test(next) ? next : `https://${next}`;
              if (/^https?:\/\//i.test(normalized)) {
                setTargetUrl(normalized);
                setReloadSeq((n) => n + 1);
              }
            }}
            className="flex shrink-0 items-center gap-2 border-b border-white/[0.06] bg-[#0D0D12] px-3 py-2"
          >
            <input
              type="text"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder={MATHLESSONS_URL}
              className="h-8 flex-1 rounded-md border border-white/10 bg-[#09090C] px-2.5 text-xs text-white outline-none focus:border-[#DC2626]"
            />
            <button
              type="submit"
              className="h-8 shrink-0 rounded-md bg-white/[0.08] px-3 text-xs font-medium text-white hover:bg-white/15 cursor-pointer"
            >
              移動
            </button>
          </form>
          <iframe
            key={`${useProxy}-${reloadSeq}-${targetUrl}`}
            src={frameSrc}
            title="kaito-games"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture; gamepad; clipboard-read; clipboard-write"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock allow-modals"
            className="flex-1 w-full border-0 bg-black"
          />
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center overflow-y-auto">
          <MiniSnakeGame />
        </div>
      )}
    </div>
  );
}
