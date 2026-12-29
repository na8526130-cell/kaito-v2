import React, { useState } from 'react';
import { ExternalLink, Loader2, Search } from 'lucide-react';

interface WikiItem {
  title: string;
  snippet: string;
}

interface WikiArticle {
  title: string;
  extract: string;
  url: string;
}

export default function KaitoWikiApp() {
  const [lang, setLang] = useState<'ja' | 'en'>('ja');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<WikiItem[]>([]);
  const [article, setArticle] = useState<WikiArticle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setLoading(true);
    setError('');
    setArticle(null);
    try {
      const res = await fetch(`/api/os/wiki?lang=${lang}&q=${encodeURIComponent(q.trim())}`);
      const data = (await res.json().catch(() => ({}))) as { items?: WikiItem[]; error?: string };
      if (!res.ok) throw new Error(data.error || '検索に失敗しました。');
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : '検索に失敗しました。');
    } finally {
      setLoading(false);
    }
  };

  const openArticle = async (title: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/os/wiki?lang=${lang}&title=${encodeURIComponent(title)}`);
      const data = (await res.json().catch(() => ({}))) as WikiArticle & { error?: string };
      if (!res.ok) throw new Error(data.error || '記事を取得できませんでした。');
      setArticle(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '記事取得に失敗しました。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#09090D] text-[#E4E4E7]">
      <form
        onSubmit={handleSearch}
        className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/[0.08] bg-[#101015] px-4 py-3"
      >
        <div className="flex rounded-lg border border-white/10 bg-[#09090C] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setLang('ja')}
            className={`rounded-md px-2.5 py-1 cursor-pointer ${lang === 'ja' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA]'}`}
          >
            JA
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`rounded-md px-2.5 py-1 cursor-pointer ${lang === 'en' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA]'}`}
          >
            EN
          </button>
        </div>
        <div className="relative flex-1 min-w-[160px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Wikipediaで検索（広告なし）..."
            className="h-9 w-full rounded-lg border border-white/10 bg-[#09090C] pl-9 pr-3 text-xs text-white outline-none focus:border-[#DC2626]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="h-9 shrink-0 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
        >
          検索
        </button>
      </form>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-3xl">
          {error && <p className="mb-3 text-xs text-[#FCA5A5]">{error}</p>}
          {loading && (
            <div className="flex items-center justify-center py-12 text-xs text-[#71717A]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#DC2626]" />
              読み込み中...
            </div>
          )}

          {!loading && article && (
            <article className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                <h2 className="font-display text-xl font-bold text-white">{article.title}</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setArticle(null)}
                    className="h-8 rounded-lg border border-white/15 px-3 text-xs text-[#D4D4D8] hover:bg-white/10 cursor-pointer"
                  >
                    一覧へ
                  </button>
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/[0.08] px-3 text-xs text-white hover:bg-white/15"
                  >
                    元記事
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <div className="whitespace-pre-wrap text-sm leading-7 text-[#D4D4D8]">
                {article.extract}
              </div>
            </article>
          )}

          {!loading && !article && items.length > 0 && (
            <div className="space-y-2.5">
              {items.map((it) => (
                <button
                  key={it.title}
                  type="button"
                  onClick={() => openArticle(it.title)}
                  className="w-full rounded-xl border border-white/[0.07] bg-[#121217] p-4 text-left transition-colors hover:border-[#DC2626]/40 hover:bg-[#17171E] cursor-pointer"
                >
                  <div className="text-sm font-semibold text-white">{it.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">{it.snippet}</p>
                </button>
              ))}
            </div>
          )}

          {!loading && !article && items.length === 0 && !error && (
            <div className="py-16 text-center text-xs text-[#71717A]">
              調べたい用語を検索するとダークモードで高速表示します。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
