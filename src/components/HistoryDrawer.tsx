import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { HistoryEntry, MediaItem } from '../types/media';
import type { BridgeFetchFn } from '../lib/youtubeKa';
import { MediaThumb } from './MediaThumb';
import { getPlatformLabel, isYouTubeShort } from '../lib/urlUtils';

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  history: HistoryEntry[];
  favorites: MediaItem[];
  onPlayItem: (item: MediaItem) => void;
  onClearHistory: () => void;
  onRemoveFavorite: (id: string) => void;
  bridgeFetch?: BridgeFetchFn;
}

export function HistoryDrawer({
  open,
  onClose,
  history,
  favorites,
  onPlayItem,
  onClearHistory,
  onRemoveFavorite,
  bridgeFetch,
}: HistoryDrawerProps) {
  const [section, setSection] = useState<'history' | 'favorites'>('history');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-white/[0.08] bg-[#131a24] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setSection('history')}
              className={`cursor-pointer border-b-2 pb-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                section === 'history'
                  ? 'border-[#ff7b1c] text-[#f1f5f9]'
                  : 'border-transparent text-[#94a3b8] hover:text-[#f1f5f9]'
              }`}
            >
              視聴履歴 ({history.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('favorites')}
              className={`cursor-pointer border-b-2 pb-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                section === 'favorites'
                  ? 'border-[#ff7b1c] text-[#f1f5f9]'
                  : 'border-transparent text-[#94a3b8] hover:text-[#f1f5f9]'
              }`}
            >
              保存済み ({favorites.length})
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {section === 'history' ? (
            history.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">
                まだ視聴履歴はありません。
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    履歴を消去
                  </button>
                </div>
                {history.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => {
                      onPlayItem(entry.item);
                      onClose();
                    }}
                    className="group flex w-full cursor-pointer gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-white/[0.05]"
                  >
                    <MediaThumb
                      src={entry.item.thumbnail}
                      videoId={entry.item.videoId}
                      alt={entry.item.title}
                      platform={entry.item.platform}
                      duration={entry.item.duration}
                      isLive={entry.item.isLive}
                      isShort={isYouTubeShort(entry.item)}
                      aspect="compact"
                      bridgeFetch={bridgeFetch}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-100">
                        {entry.item.title}
                      </p>
                      <p className="mt-1 truncate text-[11px] font-medium text-[#2dd4bf]">
                        {getPlatformLabel(entry.item.platform)} · {entry.item.channelName}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )
          ) : favorites.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              保存済みの動画はありません。
            </p>
          ) : (
            <div className="space-y-3">
              {favorites.map((item) => (
                <div
                  key={item.id}
                  className="group flex items-start gap-3 rounded-lg p-1.5 transition-colors hover:bg-white/[0.05]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onPlayItem(item);
                      onClose();
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer gap-3 text-left"
                  >
                    <MediaThumb
                      src={item.thumbnail}
                      videoId={item.videoId}
                      alt={item.title}
                      platform={item.platform}
                      duration={item.duration}
                      isLive={item.isLive}
                      isShort={isYouTubeShort(item)}
                      aspect="compact"
                      bridgeFetch={bridgeFetch}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-100">
                        {item.title}
                      </p>
                      <p className="mt-1 truncate text-[11px] font-medium text-[#2dd4bf]">
                        {getPlatformLabel(item.platform)} · {item.channelName}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFavorite(item.id)}
                    aria-label="保存から削除"
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-white/[0.08] hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
