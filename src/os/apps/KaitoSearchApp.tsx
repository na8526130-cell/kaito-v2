import React, { useState } from 'react';
import { ExternalLink, Loader2, Search, ShieldCheck } from 'lucide-react';

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export default function KaitoSearchApp() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchedQuery, setSearchedQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/os/search?q=${encodeURIComponent(q)}`);
      const data = (await res.json().catch(() => ({}))) as { results?: SearchResult[]; error?: string };
      if (!res.ok) throw new Error(data.error || '検索に失敗しました。');
      setResults(Array.isArray(data.results) ? data.results : []);
      setSearchedQuery(q);
    } catch (err) {
      setError(err instanceof Error ? err.message : '検索に失敗しました。');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#0A0A0E] text-[#F4F4F5]">
      <div className="border-b border-white/[0.08] bg-[#101015] px-4 py-3.5 sm:px-6">
        <form onSubmit={handleSearch} className="mx-auto flex max-w-3xl items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="広告・追跡なしでWeb検索..."
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090C] pl-10 pr-3 text-sm text-white placeholder-[#52525B] outline-none transition-colors focus:border-[#DC2626]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : '検索'}
          </button>
        </form>
        <div className="mx-auto mt-2 flex max-w-3xl items-center gap-1.5 text-[11px] text-[#71717A]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#DC2626]" />
          <span>トラッキング排除・メタ検索プロキシ</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-3xl">
          {error && (
            <div className="mb-4 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-4 py-3 text-xs text-[#FCA5A5]">
              {error}
            </div>
          )}

          {!searchedQuery && !loading && (
            <div className="py-16 text-center">
              <div className="font-display text-2xl font-bold tracking-tight text-white">kaito-search</div>
              <p className="mt-2 text-xs text-[#71717A]">検索キーワードを入力してプライベート検索を開始してください。</p>
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-16 text-xs text-[#A1A1AA]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#DC2626]" />
              検索中...
            </div>
          )}

          {!loading && searchedQuery && results.length === 0 && !error && (
            <div className="py-14 text-center text-xs text-[#71717A]">
              「{searchedQuery}」に一致する結果が見つかりませんでした。
            </div>
          )}

          {!loading && results.length > 0 && (
            <div className="space-y-3">
              <div className="text-[11px] text-[#71717A] tabular-nums">
                「{searchedQuery}」の検索結果 {results.length}件
              </div>
              {results.map((r, i) => {
                let host = r.url;
                try {
                  host = new URL(r.url).hostname;
                } catch {
                  // ignore
                }
                return (
                  <a
                    key={`${r.url}-${i}`}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl border border-white/[0.07] bg-[#121217] p-4 transition-colors hover:border-[#DC2626]/40 hover:bg-[#17171E]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-[#A1A1AA]">{host}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#52525B]" />
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-white hover:text-[#FCA5A5]">{r.title}</h3>
                    {r.snippet && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">{r.snippet}</p>
                    )}
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
