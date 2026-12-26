import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { StreamFormat } from '../types/media';

interface HlsPlayerProps {
  format: StreamFormat | null;
  allFormats: StreamFormat[];
  onSelectFormat: (fmt: StreamFormat) => void;
  poster?: string;
  title: string;
  isLive?: boolean;
  autoPlay?: boolean;
  onFatalError?: (reason: string) => void;
}

interface HlsLevelOption {
  index: number;
  label: string;
  height: number;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function HlsPlayer({
  format,
  allFormats,
  onSelectFormat,
  poster,
  title,
  isLive = false,
  autoPlay = true,
  onFatalError,
}: HlsPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pseudoFs, setPseudoFs] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hlsLevels, setHlsLevels] = useState<HlsLevelOption[]>([]);
  const [currentHlsLevel, setCurrentHlsLevel] = useState<number>(-1);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimerRef = useRef<number | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const playbackUrl = format ? format.proxyUrl || format.url : '';
  const audioUrl = format ? format.audioProxyUrl || format.audioUrl || '' : '';
  const isHls = Boolean(
    format && (format.protocol === 'hls' || playbackUrl.includes('.m3u8') || playbackUrl.includes('/api/proxy/hls'))
  );

  // Attach HLS.js or direct media source
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !playbackUrl) return;
    video.setAttribute('referrerpolicy', 'no-referrer');
    audioRef.current?.setAttribute('referrerpolicy', 'no-referrer');

    setPlaybackError(null);
    setHlsLevels([]);
    setCurrentHlsLevel(-1);
    setCurrentTime(0);
    setDuration(0);
    setBufferedEnd(0);
    setIsBuffering(true);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    let cancelled = false;

    const tryAutoPlay = () => {
      if (!autoPlay || cancelled) return;
      video.play().catch(() => {
        // Fallback to muted autoplay (matches reference 海斗tube HTML)
        video.muted = true;
        setIsMuted(true);
        video.play().catch(() => {});
      });
    };

    const canNativeHls = video.canPlayType('application/vnd.apple.mpegurl') !== '';

    if (isHls && canNativeHls) {
      // Match GitHub ka: play HLS natively in Safari/iOS for instant hardware-decoded startup
      video.src = playbackUrl;
      tryAutoPlay();
    } else if (isHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: isLive,
        liveSyncDurationCount: isLive ? 3 : undefined,
        backBufferLength: isLive ? 30 : 60,
      });
      hlsRef.current = hls;
      let recoveredNetwork = false;

      hls.loadSource(playbackUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_ev, data) => {
        if (cancelled) return;
        const levels: HlsLevelOption[] = data.levels
          .map((lv, idx) => ({
            index: idx,
            height: lv.height || 0,
            label: lv.height
              ? `${lv.height}p${lv.bitrate ? ` · ${Math.round(lv.bitrate / 1000)}k` : ''}`
              : `Level ${idx + 1}`,
          }))
          .sort((a, b) => b.height - a.height);
        setHlsLevels(levels);
        setIsBuffering(false);
        tryAutoPlay();
      });

      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (cancelled || !data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          if (!recoveredNetwork) {
            recoveredNetwork = true;
            hls.startLoad();
            return;
          }
          hls.destroy();
          hlsRef.current = null;
          setIsBuffering(false);
          setPlaybackError('HLSストリームの読み込みに失敗しました。');
          onFatalError?.('HLSネットワークエラー');
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        } else {
          hls.destroy();
          hlsRef.current = null;
          setIsBuffering(false);
          setPlaybackError('HLS再生エラーが発生しました。');
          onFatalError?.('HLSメディアエラー');
        }
      });
    } else {
      video.src = playbackUrl;
      tryAutoPlay();
    }

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeAttribute('src');
      video.load();
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
    };
  }, [playbackUrl, isHls, isLive, autoPlay, onFatalError]);

  // Synchronize optional adaptive audio track (<audio>) with <video>
  useEffect(() => {
    const audio = audioRef.current;
    const video = videoRef.current;
    if (!audio || !video) return;
    if (!audioUrl || isHls) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      return;
    }
    audio.src = audioUrl;
    audio.volume = volume;
    audio.muted = isMuted;
    audio.playbackRate = playbackRate;
    audio.load();
    if (!video.paused) {
      audio.currentTime = video.currentTime;
      audio.play().catch(() => {});
    }

    const onPlay = () => {
      if (Math.abs(audio.currentTime - video.currentTime) > 0.25) {
        audio.currentTime = video.currentTime;
      }
      audio.play().catch(() => {});
    };
    const onPause = () => audio.pause();
    const onSeeking = () => {
      audio.currentTime = video.currentTime;
    };
    const onSeeked = () => {
      audio.currentTime = video.currentTime;
      if (!video.paused) audio.play().catch(() => {});
    };
    const onWaiting = () => audio.pause();
    const onPlaying = () => {
      if (Math.abs(audio.currentTime - video.currentTime) > 0.25) {
        audio.currentTime = video.currentTime;
      }
      audio.play().catch(() => {});
    };
    const onRate = () => {
      audio.playbackRate = video.playbackRate;
    };
    const onTimeUpdate = () => {
      if (!video.paused && !audio.paused && Math.abs(audio.currentTime - video.currentTime) > 0.35) {
        audio.currentTime = video.currentTime;
      }
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('seeking', onSeeking);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('ratechange', onRate);
    video.addEventListener('timeupdate', onTimeUpdate);

    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('seeking', onSeeking);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('ratechange', onRate);
      video.removeEventListener('timeupdate', onTimeUpdate);
    };
  }, [audioUrl, isHls]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = isMuted;
      audioRef.current.playbackRate = playbackRate;
    }
  }, [volume, isMuted, playbackRate]);

  useEffect(() => {
    const video = videoRef.current as (HTMLVideoElement & {
      webkitDisplayingFullscreen?: boolean;
    }) | null;
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const nativeFs = Boolean(
        doc.fullscreenElement || doc.webkitFullscreenElement || video?.webkitDisplayingFullscreen
      );
      setIsFullscreen(nativeFs || pseudoFs);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pseudoFs) {
        setPseudoFs(false);
      }
    };
    onFsChange();
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    video?.addEventListener('webkitbeginfullscreen', onFsChange);
    video?.addEventListener('webkitendfullscreen', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      video?.removeEventListener('webkitbeginfullscreen', onFsChange);
      video?.removeEventListener('webkitendfullscreen', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [pseudoFs]);

  useEffect(() => {
    if (!pseudoFs) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [pseudoFs]);

  const bumpControls = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (isPlaying && !menuOpen) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 2600);
    }
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  const handleSeek = (val: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(val)) return;
    video.currentTime = val;
    setCurrentTime(val);
  };

  const handleVolumeChange = (val: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = val;
    video.muted = val === 0;
    setVolume(val);
    setIsMuted(val === 0);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      video.volume = 0.8;
      setVolume(0.8);
    }
  };

  const handleRateChange = (rate: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = rate;
    setPlaybackRate(rate);
  };

  const handleHlsLevelSelect = (idx: number) => {
    setCurrentHlsLevel(idx);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = idx;
    }
    setMenuOpen(false);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    const video = videoRef.current as (HTMLVideoElement & {
      webkitEnterFullscreen?: () => void;
      webkitExitFullscreen?: () => void;
      webkitDisplayingFullscreen?: boolean;
    }) | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    if (pseudoFs) {
      setPseudoFs(false);
      setIsFullscreen(false);
      return;
    }

    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } catch {
        setPseudoFs(false);
      }
      return;
    }

    if (video?.webkitDisplayingFullscreen && video.webkitExitFullscreen) {
      try {
        video.webkitExitFullscreen();
      } catch {
        // ignore
      }
      return;
    }

    // 1. Standard Fullscreen API (desktop & Android Chrome/Firefox)
    if (el?.requestFullscreen) {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        // fall through (e.g., blocked by iframe policy or iOS WebView)
      }
    } else if (el?.webkitRequestFullscreen) {
      try {
        await el.webkitRequestFullscreen();
        return;
      } catch {
        // fall through
      }
    }

    // 2. iOS Safari native <video> fullscreen
    if (video?.webkitEnterFullscreen && video.readyState >= 1) {
      try {
        video.webkitEnterFullscreen();
        return;
      } catch {
        // fall through to CSS fullscreen
      }
    }

    // 3. Guaranteed CSS pseudo-fullscreen fallback (works inside iframes & iPhone)
    setPseudoFs(true);
    setIsFullscreen(true);
  };

  const togglePip = () => {
    const video = videoRef.current;
    if (!video) return;
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture?.().catch(() => {});
    } else if (document.pictureInPictureEnabled) {
      video.requestPictureInPicture?.().catch(() => {});
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={bumpControls}
      onTouchStart={bumpControls}
      onMouseLeave={() => {
        if (isPlaying && !menuOpen) setControlsVisible(false);
      }}
      className={
        pseudoFs
          ? 'fixed inset-0 z-50 flex h-dvh w-screen items-center justify-center bg-black select-none'
          : 'relative aspect-video w-full overflow-hidden rounded-xl bg-black border border-white/[0.08] select-none'
      }
    >
      <video
        ref={videoRef}
        poster={poster}
        playsInline
        preload="auto"
        aria-label={title}
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onPlay={() => {
          setIsPlaying(true);
          setIsBuffering(false);
          bumpControls();
        }}
        onPause={() => {
          setIsPlaying(false);
          setControlsVisible(true);
        }}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => setIsBuffering(false)}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          setCurrentTime(v.currentTime);
          if (v.buffered.length > 0) {
            setBufferedEnd(v.buffered.end(v.buffered.length - 1));
          }
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          setDuration(Number.isFinite(d) ? d : 0);
        }}
        onError={() => {
          if (!playbackUrl) return;
          // Try next playable video format before escalating to fatal error (matches reference 海斗tube)
          const curIdx = allFormats.findIndex((f) => f.id === format?.id);
          const nextFmt = allFormats
            .slice(curIdx + 1)
            .find((f) => f.hasVideo && !f.isAudioOnly);
          if (nextFmt) {
            onSelectFormat(nextFmt);
            return;
          }
          setIsBuffering(false);
          setPlaybackError('このストリームはブラウザで直接再生できませんでした。');
          onFatalError?.('メディア要素エラー');
        }}
        className="h-full w-full cursor-pointer object-contain bg-black"
      />
      <audio ref={audioRef} preload="auto" className="hidden" />

      {/* Buffering indicator */}
      {isBuffering && !playbackError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/25 border-t-[#ff7b1c]" />
        </div>
      )}

      {/* Playback error overlay */}
      {playbackError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0B0F14]/90 px-6 text-center">
          <p className="text-sm font-medium text-slate-200">{playbackError}</p>
          <button
            type="button"
            onClick={() => onFatalError?.('再抽出要求')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#ff7b1c] px-4 py-2 text-xs font-semibold text-[#0B0F14] transition-colors hover:bg-[#FB923C]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            yt-dlpで再抽出する
          </button>
        </div>
      )}

      {/* Quality / format settings popover */}
      {menuOpen && (
        <div
          className="absolute right-3 bottom-14 z-30 w-64 max-h-72 overflow-y-auto rounded-lg border border-white/[0.12] bg-[#18202c]/95 p-3 shadow-xl backdrop-blur-sm"
          onClick={(e) => e.stopPropagation()}
        >
          {hlsLevels.length > 0 && (
            <div className="mb-3">
              <p className="mb-1.5 text-[11px] font-semibold text-slate-400">
                HLS 画質レベル
              </p>
              <div className="flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => handleHlsLevelSelect(-1)}
                  className={`cursor-pointer rounded px-2.5 py-1.5 text-left text-xs transition-colors ${
                    currentHlsLevel === -1
                      ? 'bg-[#ff7b1c]/20 font-semibold text-[#FDBA74]'
                      : 'text-slate-200 hover:bg-white/[0.06]'
                  }`}
                >
                  自動（Adaptive）
                </button>
                {hlsLevels.map((lv) => (
                  <button
                    key={lv.index}
                    type="button"
                    onClick={() => handleHlsLevelSelect(lv.index)}
                    className={`font-mono-num cursor-pointer rounded px-2.5 py-1.5 text-left text-xs transition-colors ${
                      currentHlsLevel === lv.index
                        ? 'bg-[#ff7b1c]/20 font-semibold text-[#FDBA74]'
                        : 'text-slate-200 hover:bg-white/[0.06]'
                    }`}
                  >
                    {lv.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {allFormats.length > 0 && (
            <div className="mb-3">
              <p className="mb-1.5 text-[11px] font-semibold text-slate-400">
                抽出フォーマット
              </p>
              <div className="flex flex-col gap-0.5">
                {allFormats.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      onSelectFormat(f);
                      setMenuOpen(false);
                    }}
                    className={`cursor-pointer rounded px-2.5 py-1.5 text-left text-xs transition-colors ${
                      format?.id === f.id
                        ? 'bg-[#ff7b1c]/20 font-semibold text-[#FDBA74]'
                        : 'text-slate-200 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="block truncate">{f.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-slate-400">再生速度</p>
            <div className="grid grid-cols-5 gap-1">
              {[0.5, 0.75, 1, 1.5, 2].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => handleRateChange(rate)}
                  className={`font-mono-num cursor-pointer rounded py-1 text-[11px] transition-colors ${
                    playbackRate === rate
                      ? 'bg-[#ff7b1c] font-semibold text-[#0B0F14]'
                      : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Control bar overlay */}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pt-8 pb-2.5 transition-opacity duration-200 ${
          controlsVisible || !isPlaying || menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {/* Scrubber (hidden for live streams) */}
        {!isLive && Number.isFinite(duration) && duration > 0 && (
          <div className="relative mb-2 flex items-center">
            <div className="pointer-events-none absolute inset-x-0 h-1 rounded-full bg-white/20">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-white/35"
                style={{ width: `${bufferedPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-[#ff7b1c]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="再生位置"
              className="player-slider relative z-10 h-3 w-full"
            />
          </div>
        )}

        {/* Bottom row */}
        <div className="flex items-center justify-between gap-2 text-slate-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? '一時停止' : '再生'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-white/10"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'ミュート解除' : 'ミュート'}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-white/10"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="音量"
                className="player-slider hidden w-16 sm:block"
                style={{
                  background: `linear-gradient(to right, #ff7b1c ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.25) ${(isMuted ? 0 : volume) * 100}%)`,
                  height: '4px',
                  borderRadius: '9999px',
                }}
              />
            </div>

            {isLive || !Number.isFinite(duration) || duration <= 0 ? (
              <span className="ml-1 inline-flex items-center gap-1.5 rounded bg-[#ef4444] px-2 py-0.5 text-[11px] font-extrabold text-white whitespace-nowrap">
                LIVE
              </span>
            ) : (
              <span className="font-mono-num ml-1 text-xs text-slate-200 whitespace-nowrap">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {format && (
              <span className="font-mono-num mr-1 hidden text-[11px] text-slate-300 sm:inline whitespace-nowrap">
                {isHls ? 'HLS' : format.ext?.toUpperCase() || 'MP4'}
                {format.height > 0 ? ` · ${format.height}p` : ''}
              </span>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="画質・速度設定"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-white/10"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={togglePip}
              aria-label="ピクチャーインピクチャー"
              className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-white/10 sm:flex"
            >
              <PictureInPicture2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void toggleFullscreen();
              }}
              aria-label={isFullscreen ? '全画面終了' : '全画面'}
              className="relative z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-md hover:bg-white/10 active:bg-white/20"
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
  );
}
