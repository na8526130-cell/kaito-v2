import React, { useEffect, useRef, useState } from 'react';
import { launchCloudMoon, type ScramjetSession } from './scramjetClient';

type LaunchState = 'booting' | 'ready' | 'error';

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const sessionRef = useRef<ScramjetSession | null>(null);
  const [state, setState] = useState<LaunchState>('booting');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    let cancelled = false;
    setState('booting');
    setErrorMessage('');

    launchCloudMoon(iframe, () => {
      if (!cancelled) {
        setState('ready');
      }
    })
      .then((session) => {
        if (cancelled) {
          session.dispose();
          return;
        }
        sessionRef.current = session;
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'クラウドムーンの起動中にエラーが発生しました。';
        setErrorMessage(message);
        setState('error');
      });

    return () => {
      cancelled = true;
      sessionRef.current?.dispose();
      sessionRef.current = null;
    };
  }, [attempt]);

  const handleRetry = () => {
    setAttempt((prev) => prev + 1);
  };

  return (
    <main className="fixed inset-0 w-screen h-screen overflow-hidden bg-[#090C12] m-0 p-0">
      <iframe
        ref={iframeRef}
        title="cloudmoon"
        className="w-full h-full border-0 block bg-[#090C12]"
        allow="autoplay; fullscreen; gamepad; clipboard-read; clipboard-write; microphone; pointer-lock"
        allowFullScreen
      />

      {state === 'booting' && (
        <div
          aria-live="polite"
          className="fixed inset-0 flex items-center justify-center bg-[#090C12] pointer-events-none select-none"
        >
          <div className="flex flex-col items-center gap-4">
            <div
              className="w-7 h-7 rounded-full border-2 border-white/15 border-t-white/80 animate-spin"
              aria-hidden="true"
            />
            <p className="text-sm text-[#A8B3C5] tracking-wide">読み込み中…</p>
          </div>
        </div>
      )}

      {state === 'error' && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#090C12] px-6">
          <div className="max-w-sm w-full text-center flex flex-col items-center gap-5">
            <h1 className="text-lg font-semibold text-[#F1F5F9]">起動できませんでした</h1>
            <p className="text-sm leading-relaxed text-[#94A3B8]">{errorMessage}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="px-5 py-2.5 text-sm font-medium text-[#090C12] bg-[#E2E8F0] rounded-md hover:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
            >
              再読み込み
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
