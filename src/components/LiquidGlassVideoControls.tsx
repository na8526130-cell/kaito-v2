import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  ListVideo,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RectangleHorizontal,
  RotateCw,
  Settings,
  Share2,
  SkipBack,
  SkipForward,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';

export interface LiquidQualityOption {
  label: string;
  height?: number;
  hasSeparateAudio?: boolean;
}

interface LiquidGlassVideoControlsProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  title: string;
  isAudioMode: boolean;
  isTheater: boolean;
  onToggleTheater: () => void;
  isPseudoFs: boolean;
  onSetPseudoFs: (val: boolean) => void;
  formats: LiquidQualityOption[];
  selectedQualIdx: number;
  onSelectQualIdx: (idx: number) => void;
  streamMode: 'normal' | 'hq' | 'audio';
  onSwitchStreamMode: (mode: 'normal' | 'hq' | 'audio') => void;
  hasPlaylistQueue: boolean;
  onPrev: () => void;
  onNext: () => void;
  onReload: () => void;
  onShare: () => void;
  onToggleQueue?: () => void;
}

const GLASS_PILL =
  'bg-[rgba(24,24,30,0.54)] backdrop-blur-2xl backdrop-saturate-150 border border-white/[0.15] shadow-[0_6px_22px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.16)]';

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function LiquidGlassVideoControls({
  containerRef,
  videoRef,
  title,
  isAudioMode,
  isTheater,
  onToggleTheater,
  isPseudoFs,
  onSetPseudoFs,
  formats,
  selectedQualIdx,
  onSelectQualIdx,
  streamMode,
  onSwitchStreamMode,
  hasPlaylistQueue,
  onPrev,
  onNext,
  onReload,
  onShare,
  onToggleQueue,
}: LiquidGlassVideoControlsProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [visible, setVisible] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [liked, setLiked] = useState(false);
  const [volHover, setVolHover] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const hideTimerRef = useRef<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const currentFormat = formats[selectedQualIdx];
  const isHd = Boolean(
    currentFormat &&
      ((currentFormat.height && currentFormat.height >= 720) ||
        /\b(720|1080|1440|2160|4K)p?\b/i.test(currentFormat.label)),
  );

  // Sync with the underlying <video> element owned by KaitoTubeApp
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const syncAll = () => {
      setIsPlaying(!v.paused && !v.ended);
      setCurrentTime(v.currentTime || 0);
      setDuration(Number.isFinite(v.duration) ? v.duration : 0);
      setVolume(v.volume);
      setIsMuted(v.muted);
      setPlaybackRate(v.playbackRate);
      if (v.buffered.length > 0) {
        setBufferedEnd(v.buffered.end(v.buffered.length - 1));
      }
    };

    const onPlay = () => {
      setIsPlaying(true);
      setIsBuffering(false);
    };
    const onPause = () => {
      setIsPlaying(false);
      setVisible(true);
    };
    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => setIsBuffering(false);
    const onTime = () => {
      if (!isScrubbing) setCurrentTime(v.currentTime || 0);
      if (v.buffered.length > 0) {
        setBufferedEnd(v.buffered.end(v.buffered.length - 1));
      }
    };
    const onDur = () => setDuration(Number.isFinite(v.duration) ? v.duration : 0);
    const onVol = () => {
      setVolume(v.volume);
      setIsMuted(v.muted);
    };
    const onRate = () => setPlaybackRate(v.playbackRate);

    syncAll();
    v.addEventListener('play', onPlay);
    v.addEventListener('pause', onPause);
    v.addEventListener('waiting', onWaiting);
    v.addEventListener('canplay', onCanPlay);
    v.addEventListener('playing', onCanPlay);
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('durationchange', onDur);
    v.addEventListener('loadedmetadata', onDur);
    v.addEventListener('volumechange', onVol);
    v.addEventListener('ratechange', onRate);

    return () => {
      v.removeEventListener('play', onPlay);
      v.removeEventListener('pause', onPause);
      v.removeEventListener('waiting', onWaiting);
      v.removeEventListener('canplay', onCanPlay);
      v.removeEventListener('playing', onCanPlay);
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('durationchange', onDur);
      v.removeEventListener('loadedmetadata', onDur);
      v.removeEventListener('volumechange', onVol);
      v.removeEventListener('ratechange', onRate);
    };
  }, [videoRef, isScrubbing]);

  // Reset local liked indicator when video changes
  useEffect(() => {
    setLiked(false);
  }, [title]);

  // Fullscreen state tracking
  useEffect(() => {
    const v = videoRef.current as (HTMLVideoElement & { webkitDisplayingFullscreen?: boolean }) | null;
    const onFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const nativeFs = Boolean(
        doc.fullscreenElement || doc.webkitFullscreenElement || v?.webkitDisplayingFullscreen,
      );
      setIsFullscreen(nativeFs || isPseudoFs);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isPseudoFs) {
        onSetPseudoFs(false);
      }
    };
    onFs();
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    v?.addEventListener('webkitbeginfullscreen', onFs);
    v?.addEventListener('webkitendfullscreen', onFs);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
      v?.removeEventListener('webkitbeginfullscreen', onFs);
      v?.removeEventListener('webkitendfullscreen', onFs);
      window.removeEventListener('keydown', onKey);
    };
  }, [videoRef, isPseudoFs, onSetPseudoFs]);

  // Lock body scroll in CSS pseudo-fullscreen
  useEffect(() => {
    if (!isPseudoFs) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isPseudoFs]);

  // Auto-hide timer
  const bumpVisible = () => {
    setVisible(true);
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    if (isPlaying && !menuOpen && !isScrubbing) {
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
      }, 2800);
    }
  };

  useEffect(() => {
    if (!isPlaying || menuOpen || isScrubbing) {
      setVisible(true);
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
      return;
    }
    hideTimerRef.current = window.setTimeout(() => setVisible(false), 2800);
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, menuOpen, isScrubbing]);

  if (isAudioMode) return null;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
    bumpVisible();
  };

  const handleVideoSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    if (!visible && (e.nativeEvent as PointerEvent).pointerType === 'touch') {
      bumpVisible();
      return;
    }
    togglePlay();
  };

  const seekBy = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    const dur = Number.isFinite(v.duration) ? v.duration : 0;
    const next = Math.max(0, Math.min(dur || Infinity, v.currentTime + delta));
    v.currentTime = next;
    setCurrentTime(next);
    bumpVisible();
  };

  const handlePrev = () => {
    if (hasPlaylistQueue) onPrev();
    else seekBy(-10);
  };

  const handleNext = () => {
    if (hasPlaylistQueue) onNext();
    else seekBy(10);
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const next = !v.muted;
    v.muted = next;
    setIsMuted(next);
    if (!next && v.volume === 0) {
      v.volume = 0.8;
      setVolume(0.8);
    }
    bumpVisible();
  };

  const handleVolumeChange = (val: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = val;
    v.muted = val === 0;
    setVolume(val);
    setIsMuted(val === 0);
    bumpVisible();
  };

  const handleRateChange = (rate: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = rate;
    setPlaybackRate(rate);
  };

  const togglePip = () => {
    const v = videoRef.current;
    if (!v) return;
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture?.().catch(() => {});
    } else if (document.pictureInPictureEnabled) {
      v.requestPictureInPicture?.().catch(() => {});
    }
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    const v = videoRef.current as (HTMLVideoElement & {
      webkitEnterFullscreen?: () => void;
      webkitExitFullscreen?: () => void;
      webkitDisplayingFullscreen?: boolean;
    }) | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    if (isPseudoFs) {
      onSetPseudoFs(false);
      setIsFullscreen(false);
      return;
    }

    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } catch {
        onSetPseudoFs(false);
      }
      return;
    }

    if (v?.webkitDisplayingFullscreen && v.webkitExitFullscreen) {
      try {
        v.webkitExitFullscreen();
      } catch {
        // ignore
      }
      return;
    }

    if (el?.requestFullscreen) {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        // fallback below
      }
    } else if (el?.webkitRequestFullscreen) {
      try {
        await el.webkitRequestFullscreen();
        return;
      } catch {
        // fallback below
      }
    }

    if (v?.webkitEnterFullscreen && v.readyState >= 1) {
      try {
        v.webkitEnterFullscreen();
        return;
      } catch {
        // fallback below
      }
    }

    onSetPseudoFs(true);
    setIsFullscreen(true);
  };

  const seekAtClientX = (clientX: number) => {
    const track = trackRef.current;
    const v = videoRef.current;
    if (!track || !v || duration <= 0) return;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const next = pct * duration;
    v.currentTime = next;
    setCurrentTime(next);
  };

  const handleTrackHover = (clientX: number) => {
    const track = trackRef.current;
    if (!track || duration <= 0) return;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setHoverPct(pct * 100);
    setHoverTime(pct * duration);
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;
  const showUi = visible || !isPlaying || menuOpen || isScrubbing;

  return (
    <div
      onMouseMove={bumpVisible}
      onTouchStart={bumpVisible}
      onMouseLeave={() => {
        if (isPlaying && !menuOpen && !isScrubbing) setVisible(false);
      }}
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between select-none"
    >
      {/* Click / double-click layer over the video surface */}
      <div
        onClick={handleVideoSurfaceClick}
        onDoubleClick={(e) => {
          e.stopPropagation();
          void toggleFullscreen();
        }}
        className="pointer-events-auto absolute inset-0 cursor-pointer"
      />

      {/* Buffering spinner */}
      {isBuffering && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-white/25 border-t-[#ff0033]" />
        </div>
      )}

      {/* Fullscreen top bar (matches IMG_0130) */}
      <div
        className={`relative z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-black/70 via-black/35 to-transparent px-4 pt-3 pb-7 transition-opacity duration-200 ${
          isFullscreen && showUi ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <p className="truncate text-sm sm:text-base font-semibold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
          {title}
        </p>
        {onToggleQueue && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isFullscreen) void toggleFullscreen();
              onToggleQueue();
            }}
            aria-label="再生リスト"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md hover:bg-white/20 cursor-pointer"
          >
            <ListVideo className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Bottom Controls Cluster */}
      <div
        className={`relative z-10 mt-auto transition-opacity duration-200 ${
          showUi ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Soft bottom legibility fade */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/35 to-transparent" />

        {/* Fullscreen floating right action capsule (matches IMG_0130) */}
        {isFullscreen && (
          <div className="relative z-10 mb-2 flex justify-end px-3 sm:px-4">
            <div className="inline-flex h-9 items-center gap-0.5 rounded-full border border-white/20 bg-white/15 px-1.5 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_6px_20px_rgba(0,0,0,0.3)]">
              <button
                type="button"
                onClick={() => setLiked((v) => !v)}
                aria-label="高評価"
                className={`flex h-7 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/20 cursor-pointer ${
                  liked ? 'text-[#ff3366]' : 'text-white'
                }`}
              >
                <ThumbsUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onShare}
                aria-label="共有"
                className="flex h-7 w-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/20 cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onReload}
                aria-label="再取得"
                className="flex h-7 w-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/20 cursor-pointer"
              >
                <RotateCw className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Settings Popover (Liquid Glass) */}
        {menuOpen && (
          <div
            className="absolute right-3 bottom-16 z-30 w-64 max-h-72 overflow-y-auto rounded-2xl border border-white/18 bg-[rgba(18,18,24,0.82)] p-3 text-white shadow-[0_18px_48px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl backdrop-saturate-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3">
              <p className="mb-1.5 text-[11px] font-semibold text-white/60">ストリーム</p>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['normal', '通常'],
                    ['hq', '高画質'],
                    ['audio', '音声'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      onSwitchStreamMode(m);
                      setMenuOpen(false);
                    }}
                    className={`h-7 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      streamMode === m
                        ? 'bg-[#ff0033] text-white'
                        : 'bg-white/[0.08] text-white/80 hover:bg-white/[0.15]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {formats.length > 0 && (
              <div className="mb-3">
                <p className="mb-1.5 text-[11px] font-semibold text-white/60">画質</p>
                <div className="flex flex-col gap-0.5">
                  {formats.map((f, idx) => (
                    <button
                      key={`${f.label}-${idx}`}
                      type="button"
                      onClick={() => {
                        onSelectQualIdx(idx);
                        setMenuOpen(false);
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                        selectedQualIdx === idx
                          ? 'bg-[#ff0033]/25 font-semibold text-white'
                          : 'text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <span className="block truncate">
                        {f.label}
                        {f.hasSeparateAudio ? ' (同期)' : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-white/60">再生速度</p>
              <div className="grid grid-cols-6 gap-1">
                {RATES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleRateChange(r)}
                    className={`rounded-md py-1 text-[10px] font-semibold tabular-nums transition-colors cursor-pointer ${
                      playbackRate === r
                        ? 'bg-[#ff0033] text-white'
                        : 'bg-white/[0.08] text-white/80 hover:bg-white/[0.15]'
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="relative z-10 px-2.5 sm:px-3.5 pb-2.5">
          {/* Progress Scrubber Bar (Red -> Pink gradient like IMG_0131 / IMG_0130) */}
          <div
            ref={trackRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              setIsScrubbing(true);
              seekAtClientX(e.clientX);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onPointerMove={(e) => {
              handleTrackHover(e.clientX);
              if (isScrubbing) seekAtClientX(e.clientX);
            }}
            onPointerUp={() => setIsScrubbing(false)}
            onPointerCancel={() => setIsScrubbing(false)}
            onMouseLeave={() => setHoverTime(null)}
            className="group relative flex h-5 w-full cursor-pointer items-center touch-none"
          >
            {hoverTime !== null && (
              <div
                style={{ left: `${hoverPct}%` }}
                className="pointer-events-none absolute -top-6 -translate-x-1/2 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums backdrop-blur-md"
              >
                {fmtTime(hoverTime)}
              </div>
            )}
            <div className="relative h-[3px] w-full rounded-full bg-white/30 transition-[height] duration-150 group-hover:h-[5px]">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-white/45"
                style={{ width: `${bufferedPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, #ff0033 0%, #ff2d78 100%)',
                }}
              />
              <div
                style={{ left: `${progressPct}%` }}
                className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff0033] shadow-[0_0_8px_rgba(255,0,51,0.65)] transition-transform duration-150 group-hover:scale-110"
              />
            </div>
          </div>

          {/* Floating Frosted Glass Capsule Row */}
          <div className="mt-1 flex items-center justify-between gap-2 text-white">
            {/* Left group: circular play + transport pill + time pill */}
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? '一時停止' : '再生'}
                className={`${GLASS_PILL} flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-white/20 cursor-pointer`}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 sm:h-[18px] sm:w-[18px] fill-current" />
                ) : (
                  <Play className="h-4 w-4 sm:h-[18px] sm:w-[18px] translate-x-[1px] fill-current" />
                )}
              </button>

              <div
                className={`${GLASS_PILL} flex h-9 sm:h-10 shrink-0 items-center gap-0.5 rounded-full px-1`}
                onMouseEnter={() => setVolHover(true)}
                onMouseLeave={() => setVolHover(false)}
              >
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label={hasPlaylistQueue ? '前の動画' : '10秒戻る'}
                  title={hasPlaylistQueue ? '前の動画' : '10秒戻る'}
                  className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
                >
                  <SkipBack className="h-4 w-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label={hasPlaylistQueue ? '次の動画' : '10秒進む'}
                  title={hasPlaylistQueue ? '次の動画' : '10秒進む'}
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
                >
                  <SkipForward className="h-4 w-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'ミュート解除' : 'ミュート'}
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <div
                  className={`hidden sm:flex items-center overflow-hidden transition-all duration-200 ${
                    volHover ? 'w-16 pr-2 opacity-100' : 'w-0 opacity-0'
                  }`}
                >
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    aria-label="音量"
                    className="h-1 w-full cursor-pointer accent-white"
                  />
                </div>
              </div>

              <div
                className={`${GLASS_PILL} hidden xs:inline-flex sm:inline-flex h-9 sm:h-10 shrink-0 items-center rounded-full px-3 text-[11px] sm:text-xs font-medium text-white/95 tabular-nums whitespace-nowrap`}
              >
                {fmtTime(currentTime)} / {fmtTime(duration)}
              </div>
            </div>

            {/* Center collapse button in fullscreen (matches IMG_0130) */}
            {isFullscreen && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label="全画面を閉じる"
                className={`${GLASS_PILL} hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-white/20 cursor-pointer`}
              >
                <ChevronUp className="h-4 w-4" />
              </button>
            )}

            {/* Right capsule: Settings (with HD badge) + Theater + PiP + Fullscreen */}
            <div className={`${GLASS_PILL} flex h-9 sm:h-10 shrink-0 items-center gap-0.5 rounded-full px-1`}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="設定"
                title="画質・再生速度・ストリーム"
                className="relative flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
              >
                <Settings className={`h-4 w-4 transition-transform ${menuOpen ? 'rotate-45' : ''}`} />
                {isHd && (
                  <span className="pointer-events-none absolute top-0.5 right-0 rounded-[3px] bg-[#ff0033] px-[3px] text-[7px] font-extrabold leading-[10px] tracking-tight text-white">
                    HD
                  </span>
                )}
              </button>
              {!isFullscreen && (
                <button
                  type="button"
                  onClick={onToggleTheater}
                  aria-label="シアターモード"
                  title="シアターモード"
                  className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer ${
                    isTheater ? 'text-[#ff3366]' : 'text-white'
                  }`}
                >
                  <RectangleHorizontal className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={togglePip}
                aria-label="ピクチャーインピクチャー"
                title="ピクチャーインピクチャー"
                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
              >
                <PictureInPicture2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? '全画面終了' : '全画面'}
                title={isFullscreen ? '全画面終了' : '全画面'}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize className="h-4 w-4" />
                ) : (
                  <Maximize className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
