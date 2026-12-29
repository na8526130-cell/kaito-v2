import React, { useState } from 'react';
import { Loader2, Search } from 'lucide-react';

interface JishoEntry {
  word: string;
  reading: string;
  senses: Array<{ pos: string; meanings: string }>;
}

interface EnEntry {
  word: string;
  phonetic: string;
  meanings: Array<{
    partOfSpeech: string;
    definitions: Array<{ definition: string; example: string }>;
  }>;
}

export default function KaitoDictApp() {
  const [q, setQ] = useState('');
  const [jisho, setJisho] = useState<JishoEntry[]>([]);
  const [english, setEnglish] = useState<EnEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const res = await fetch(`/api/os/dict?q=${encodeURIComponent(q.trim())}`);
      const data = (await res.json().catch(() => ({}))) as {
        jisho?: JishoEntry[];
        english?: EnEntry[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || '辞書検索に失敗しました。');
      setJisho(Array.isArray(data.jisho) ? data.jisho : []);
      setEnglish(Array.isArray(data.english) ? data.english : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : '辞書検索に失敗しました。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#0A0A0E] text-[#F4F4F5]">
      <form
        onSubmit={handleSearch}
        className="flex shrink-0 items-center gap-2 border-b border-white/[0.08] bg-[#101015] px-4 py-3"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="日本語または英単語を入力..."
            className="h-9 w-full rounded-lg border border-white/10 bg-[#09090C] pl-9 pr-3 text-xs text-white outline-none focus:border-[#DC2626]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="h-9 shrink-0 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
        >
          調べる
        </button>
      </form>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-2xl space-y-5">
          {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}
          {loading && (
            <div className="flex items-center justify-center py-12 text-xs text-[#71717A]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#DC2626]" />
              検索中...
            </div>
          )}

          {!loading && english.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-[#71717A]">英英辞書</h3>
              {english.map((e, i) => (
                <div key={`${e.word}-${i}`} className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-2.5">
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-bold text-white">{e.word}</span>
                    {e.phonetic && <span className="text-xs text-[#A1A1AA]">{e.phonetic}</span>}
                  </div>
                  {e.meanings.map((m, j) => (
                    <div key={j} className="space-y-1">
                      <div className="text-[11px] font-semibold text-[#FCA5A5]">{m.partOfSpeech}</div>
                      {m.definitions.map((d, k) => (
                        <div key={k} className="text-xs text-[#E4E4E7]">
                          <span>・{d.definition}</span>
                          {d.example && <div className="ml-3 mt-0.5 text-[11px] text-[#71717A]">“{d.example}”</div>}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </section>
          )}

          {!loading && jisho.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-[#71717A]">和英・日本語辞書</h3>
              {jisho.map((entry, idx) => (
                <div key={`${entry.word}-${idx}`} className="rounded-xl border border-white/[0.08] bg-[#121217] p-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-bold text-white">{entry.word}</span>
                    {entry.reading && entry.reading !== entry.word && (
                      <span className="text-xs text-[#A1A1AA]">{entry.reading}</span>
                    )}
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {entry.senses.map((s, si) => (
                      <div key={si} className="text-xs">
                        {s.pos && <span className="mr-2 text-[11px] text-[#FCA5A5]">[{s.pos}]</span>}
                        <span className="text-[#E4E4E7]">{s.meanings}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          {!loading && searched && !error && jisho.length === 0 && english.length === 0 && (
            <div className="py-12 text-center text-xs text-[#71717A]">該当する単語が見つかりませんでした。</div>
          )}

          {!loading && !searched && (
            <div className="py-16 text-center text-xs text-[#71717A]">
              Jisho・Free Dictionary APIを利用して意味や読みを表示します。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
