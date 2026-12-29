import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Save, Trash2 } from 'lucide-react';

interface LinkItem {
  label: string;
  url: string;
}

interface KaitoLinkAppProps {
  token: string;
  defaultSlug: string;
  defaultName: string;
}

export default function KaitoLinkApp({ token, defaultSlug, defaultName }: KaitoLinkAppProps) {
  const [slug, setSlug] = useState(defaultSlug.toLowerCase());
  const [title, setTitle] = useState(defaultName);
  const [bio, setBio] = useState('');
  const [accent, setAccent] = useState('#dc2626');
  const [items, setItems] = useState<LinkItem[]>([{ label: '', url: '' }]);
  const [savedSlug, setSavedSlug] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!token) return;
    void fetch('/api/os/link/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d: { page?: { slug: string; title: string; bio: string; accent: string; items: LinkItem[] } | null }) => {
        if (d.page) {
          setSlug(d.page.slug);
          setSavedSlug(d.page.slug);
          setTitle(d.page.title);
          setBio(d.page.bio);
          setAccent(d.page.accent);
          setItems(d.page.items.length ? d.page.items : [{ label: '', url: '' }]);
        }
      })
      .catch(() => {});
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await fetch('/api/os/link/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slug: slug.trim(),
          title: title.trim(),
          bio: bio.trim(),
          accent,
          items: items.filter((it) => it.label.trim() && it.url.trim()),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { page?: { slug: string }; error?: string };
      if (!res.ok || !data.page) throw new Error(data.error || '保存に失敗しました。');
      setSavedSlug(data.page.slug);
      setMsg('公開ページを保存しました。');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '保存に失敗しました。');
    }
  };

  return (
    <div className="flex h-full flex-col md:flex-row bg-[#0A0A0E] text-[#F4F4F5] overflow-hidden">
      <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 border-b md:border-b-0 md:border-r border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-white">kaito-link 編集</h2>
          {savedSlug && (
            <a
              href={`/l/${savedSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center gap-1 rounded border border-white/15 px-2.5 text-[11px] text-[#FCA5A5] hover:bg-white/10"
            >
              /l/{savedSlug}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="text-[11px] text-[#A1A1AA]">
            公開スラッグ
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#121217] px-3 text-xs text-white outline-none focus:border-[#DC2626]"
            />
          </label>
          <label className="text-[11px] text-[#A1A1AA]">
            テーマカラー
            <input
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
              className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-[#121217] p-1"
            />
          </label>
        </div>

        <label className="block text-[11px] text-[#A1A1AA]">
          表示タイトル
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#121217] px-3 text-xs text-white outline-none focus:border-[#DC2626]"
          />
        </label>

        <label className="block text-[11px] text-[#A1A1AA]">
          自己紹介
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-lg border border-white/10 bg-[#121217] p-2.5 text-xs text-white outline-none focus:border-[#DC2626]"
          />
        </label>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#A1A1AA]">リンク一覧</span>
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, { label: '', url: '' }])}
              className="inline-flex h-7 items-center gap-1 rounded border border-white/15 px-2 text-[11px] text-white hover:bg-white/10 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              追加
            </button>
          </div>
          {items.map((it, idx) => (
            <div key={idx} className="flex gap-1.5">
              <input
                type="text"
                placeholder="表示名"
                value={it.label}
                onChange={(e) =>
                  setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                }
                className="h-8 w-28 sm:w-36 rounded-md border border-white/10 bg-[#121217] px-2 text-xs text-white outline-none"
              />
              <input
                type="url"
                placeholder="https://..."
                value={it.url}
                onChange={(e) =>
                  setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)))
                }
                className="h-8 flex-1 rounded-md border border-white/10 bg-[#121217] px-2 text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#71717A] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {err && <p className="text-xs text-[#FCA5A5]">{err}</p>}
        {msg && <p className="text-xs text-emerald-400">{msg}</p>}

        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
        >
          <Save className="h-3.5 w-3.5" />
          保存して公開
        </button>
      </form>

      {/* Live Preview */}
      <div className="w-full md:w-72 shrink-0 overflow-y-auto bg-[#07070A] p-6">
        <div className="mx-auto max-w-[240px]">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full" style={{ backgroundColor: accent }} />
          <div className="text-center text-sm font-bold text-white">{title || 'タイトル'}</div>
          <p className="mt-1 mb-4 text-center text-[11px] leading-relaxed text-[#A1A1AA]">{bio}</p>
          <div className="space-y-2">
            {items
              .filter((x) => x.label.trim())
              .map((it, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-white/10 bg-[#141419] px-3 py-2 text-center text-xs font-medium text-white"
                >
                  {it.label}
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
