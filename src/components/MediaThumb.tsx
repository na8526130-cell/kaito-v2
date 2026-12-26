import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import type { Platform } from '../types/media';
import type { BridgeFetchFn } from '../lib/youtubeKa';
import { fetchBase64Thumbnail, getCachedBase64Thumb } from '../lib/thumbCache';

interface MediaThumbProps {
  src?: string;
  videoId?: string;
  alt: string;
  platform: Platform;
  duration?: string;
  isLive?: boolean;
  isShort?: boolean;
  aspect?: 'video' | 'compact' | 'vertical';
  bridgeFetch?: BridgeFetchFn;
}

export function MediaThumb({
  src,
  videoId,
  alt,
  platform,
  duration,
  isLive,
  isShort,
  aspect = 'video',
  bridgeFetch,
}: MediaThumbProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [dataUrl, setDataUrl] = useState<string>(() => getCachedBase64Thumb(src));
  const [failed, setFailed] = useState(false);

  // Only trigger thumbnail fetch when the card nears the viewport
  useEffect(() => {
    if (inView || getCachedBase64Thumb(src)) return;
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          obs.disconnect();
        }
      },
      { rootMargin: '120px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [inView, src]);

  useEffect(() => {
    setFailed(false);
    const cached = getCachedBase64Thumb(src);
    if (cached) {
      setDataUrl(cached);
      return;
    }
    if (!src && !videoId) {
      setDataUrl('');
      return;
    }
    if (!inView) return;

    let cancelled = false;
    setDataUrl('');
    // Defer thumbnail fetch slightly so video list/playback requests always go first
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      fetchBase64Thumbnail(src || '', bridgeFetch, videoId).then((res) => {
        if (cancelled) return;
        if (res) {
          setDataUrl(res);
        } else {
          setFailed(true);
        }
      });
    }, 100);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [src, videoId, bridgeFetch, inView]);

  const fallbackBg =
    platform === 'youtube'
      ? 'from-[#1f1614] via-[#171a21] to-[#11161d]'
      : 'from-[#1f141e] via-[#181622] to-[#1c1713]';

  const sizeClass =
    aspect === 'compact'
      ? 'aspect-video w-36 shrink-0 rounded-lg'
      : aspect === 'vertical'
        ? 'aspect-[9/16] w-full'
        : 'aspect-video w-full';

  return (
    <div ref={containerRef} className={`relative overflow-hidden bg-[#18202c] ${sizeClass}`}>
      {dataUrl && !failed ? (
        <img
          src={dataUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div
          className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${fallbackBg} text-slate-400`}
        >
          <Play className="h-6 w-6 opacity-60" strokeWidth={1.75} />
          <span className="mt-1.5 text-[11px] font-medium opacity-75">
            {platform === 'youtube' ? 'YouTube' : 'Instagram'}
          </span>
        </div>
      )}

      {isShort && (
        <div className="pointer-events-none absolute top-1.5 left-1.5 rounded bg-[#ff7b1c] px-1.5 py-0.5 text-[10px] font-extrabold leading-tight text-[#111827]">
          ショート
        </div>
      )}

      {(isLive || duration) && (
        <div
          className={`font-mono-num pointer-events-none absolute right-1.5 bottom-1.5 rounded px-1.5 py-0.5 text-[11px] font-semibold leading-tight ${
            isLive
              ? 'bg-[#ef4444] text-white'
              : 'bg-[#0a0e14]/85 text-white'
          }`}
        >
          {isLive ? 'LIVE' : duration}
        </div>
      )}
    </div>
  );
}
