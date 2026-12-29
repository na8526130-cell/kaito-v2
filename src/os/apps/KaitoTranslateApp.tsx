import React, { useState } from 'react';
import { ArrowRightLeft, Loader2 } from 'lucide-react';

export default function KaitoTranslateApp() {
  const [mode, setMode] = useState<'translate' | 'webpage' | 'summary'>('translate');
  const [sourceLang, setSourceLang] = useState('en');
  const [targetLang, setTargetLang] = useState('ja');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult('');
    try {
      const res = await fetch('/api/os/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, sourceLang, targetLang, text, url }),
      });
      const data = (await res.json().catch(() => ({}))) as { result?: string; error?: string };
      if (!res.ok) throw new Error(data.error || '処理に失敗しました。');
      setResult(data.result || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : '処理に失敗しました。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#0A0A0E] text-[#F4F4F5]">
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-white/[0.08] bg-[#101015] px-3 py-2">
        {[
          { id: 'translate', label: 'テキスト翻訳' },
          { id: 'webpage', label: 'Webページ翻訳' },
          { id: 'summary', label: '文章要約' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setMode(t.id as 'translate' | 'webpage' | 'summary');
              setResult('');
              setError('');
            }}
            className={`h-8 rounded-lg px-3 text-xs font-medium cursor-pointer whitespace-nowrap ${
              mode === t.id ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:bg-white/[0.08]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleRun} className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {mode !== 'summary' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value)}
                className="h-9 rounded-lg border border-white/10 bg-[#121217] px-3 text-white outline-none"
              >
                <option value="en">英語</option>
                <option value="ja">日本語</option>
                <option value="zh">中国語</option>
                <option value="ko">韓国語</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setSourceLang(targetLang);
                  setTargetLang(sourceLang);
                }}
                aria-label="言語を入れ替え"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#121217] text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
              </button>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="h-9 rounded-lg border border-white/10 bg-[#121217] px-3 text-white outline-none"
              >
                <option value="ja">日本語</option>
                <option value="en">英語</option>
                <option value="zh">中国語</option>
                <option value="ko">韓国語</option>
              </select>
            </div>
          )}

          {mode === 'webpage' ? (
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#121217] px-3 text-xs text-white outline-none focus:border-[#DC2626]"
            />
          ) : (
            <textarea
              required
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={mode === 'summary' ? '要約したい長文を貼り付け...' : '翻訳するテキストを入力...'}
              className="w-full rounded-xl border border-white/10 bg-[#121217] p-3.5 text-sm leading-relaxed text-white outline-none focus:border-[#DC2626]"
            />
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#DC2626] px-5 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {mode === 'summary' ? '要約する' : '翻訳する'}
          </button>

          {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}

          {result && (
            <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-4">
              <div className="mb-2 text-[11px] font-medium text-[#71717A]">結果</div>
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#F4F4F5]">{result}</div>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
