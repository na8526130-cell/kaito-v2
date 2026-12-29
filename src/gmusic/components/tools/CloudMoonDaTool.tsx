import React, { useState } from 'react';

function isGasRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { google?: { script?: { run?: unknown } } }).google?.script?.run)
  );
}

export const CloudMoonDaTool: React.FC = () => {
  const [reloadSeq, setReloadSeq] = useState(0);

  if (isGasRuntime()) {
    return (
      <div className="w-full h-[72vh] min-h-[500px] rounded-2xl overflow-hidden bg-[#090C12] flex items-center justify-center px-6">
        <div className="max-w-sm w-full text-center flex flex-col items-center gap-5">
          <h1 className="text-lg font-semibold text-[#F1F5F9]">起動できませんでした</h1>
          <p className="text-sm leading-relaxed text-[#94A3B8]">
            GAS 版では WebSocket サーバー（/wisp/）および Service Worker を動作できないため、Render 等のサーバー版でご利用ください。
          </p>
          <button
            type="button"
            onClick={() => setReloadSeq((prev) => prev + 1)}
            className="px-5 py-2.5 text-sm font-medium text-[#090C12] bg-[#E2E8F0] rounded-md hover:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
          >
            再読み込み
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-[72vh] min-h-[500px] rounded-2xl overflow-hidden bg-[#090C12]">
      <iframe
        key={`cloudmoonda-${reloadSeq}`}
        src="/cloudmoonda.html"
        title="cloudmoon"
        className="w-full h-full border-0 block bg-[#090C12]"
        allow="autoplay; fullscreen; gamepad; clipboard-read; clipboard-write; microphone; pointer-lock"
        allowFullScreen
      />
    </div>
  );
};
