import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Link2 } from 'lucide-react';

interface KaitoShortAppProps {
  token: string;
}

interface ShortItem {
  code: string;
  targetUrl: string;
  clicks: number;
  createdAt: string;
}

export default function KaitoShortApp({ token }: KaitoShortAppProps) {
  const [url, setUrl] = useState('');
  const [items, setItems] = useState<ShortItem[]>([]);
  const [copiedCode, setCopiedCode] = useState('');
  const [error, setError] = useState('');

  const loadList = async () => {
    if (!token) return;
    const res = await fetch('/api/os/shorts', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json().catch(() => ({}))) as { shorts?: ShortItem[] };
    if (Array.isArray(data.shorts)) setItems(data.shorts);
  };

  useEffect(() => {
    void loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleShorten = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/api/os/short', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ targetUrl: url.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { short?: ShortItem; error?: string };
      if (!res.ok || !data.short) throw new Error(data.error || '短縮に失敗しました。');
      setItems((prev) => [data.short!, ...prev]);
      setUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '短縮に失敗しました。');
    }
  };

  const copyShort = (code: string) => {
    const full = `${window.location.origin}/s/${code}`;
    void navigator.clipboard.writeText(full).then(() => {
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(''), 1800);
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-[#0A0A0E] p-4 text-[#F4F4F5] sm:p-6">
      <div className="mx-auto max-w-xl space-y-5">
        <div>
          <h2 className="font-display text-lg font-bold text-white">kaito-short</h2>
          <p className="mt-1 text-xs text-[#71717A]">長いURLを短いリダイレクトURLに変換します。</p>
        </div>

        <form onSubmit={handleShorten} className="flex gap-2">
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/very/long/url"
            className="h-10 flex-1 rounded-lg border border-white/10 bg-[#121217] px-3 text-xs text-white outline-none focus:border-[#DC2626]"
          />
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
          >
            <Link2 className="h-3.5 w-3.5" />
            短縮
          </button>
        </form>

        {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}

        <div className="space-y-2">
          {items.length === 0 ? (
            <div className="rounded-xl border border-white/[0.06] bg-[#121217] p-6 text-center text-xs text-[#71717A]">
              作成した短縮URLがここに表示されます。
            </div>
          ) : (
            items.map((it) => {
              const shortUrl = `${window.location.origin}/s/${it.code}`;
              return (
                <div
                  key={it.code}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#121217] p-3"
                >
                  <div className="min-w-0">
                    <a
                      href={`/s/${it.code}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#FCA5A5] hover:underline"
                    >
                      {shortUrl}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <div className="mt-0.5 truncate text-[11px] text-[#71717A]">{it.targetUrl}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-[11px] text-[#A1A1AA] tabular-nums">{it.clicks}回</span>
                    <button
                      type="button"
                      onClick={() => copyShort(it.code)}
                      className="inline-flex h-7 items-center gap-1 rounded border border-white/15 px-2 text-[11px] text-white hover:bg-white/10 cursor-pointer"
                    >
                      {copiedCode === it.code ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
