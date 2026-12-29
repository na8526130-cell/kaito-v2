import React, { useState } from 'react';
import { Check, Copy, Search, Send } from 'lucide-react';

interface KaitoPasteAppProps {
  token: string;
  initialId?: string;
}

interface PasteData {
  id: string;
  title: string;
  content: string;
  language: string;
  burnAfterRead: boolean;
  views: number;
}

export default function KaitoPasteApp({ token, initialId = '' }: KaitoPasteAppProps) {
  const [tab, setTab] = useState<'create' | 'open'>(initialId ? 'open' : 'create');
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('text');
  const [content, setContent] = useState('');
  const [ttlHours, setTtlHours] = useState(24);
  const [burnAfterRead, setBurnAfterRead] = useState(false);
  const [createdId, setCreatedId] = useState('');
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState('');

  const [lookupId, setLookupId] = useState(initialId);
  const [loaded, setLoaded] = useState<PasteData | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      const res = await fetch('/api/os/paste', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ title, content, language, ttlHours, burnAfterRead }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error || '保存に失敗しました。');
      setCreatedId(data.id);
      setCopied(false);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '保存に失敗しました。');
    }
  };

  const handleOpen = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const id = lookupId.trim().replace(/^#?paste\//, '');
    if (!id) return;
    setErr('');
    setLoaded(null);
    try {
      const res = await fetch(`/api/os/paste/${encodeURIComponent(id)}`);
      const data = (await res.json().catch(() => ({}))) as PasteData & { error?: string };
      if (!res.ok) throw new Error(data.error || '取得できませんでした。');
      setLoaded(data);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '取得できませんでした。');
    }
  };

  const copyText = (text: string) => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="flex h-full flex-col bg-[#0A0A0E] text-[#F4F4F5]">
      <div className="flex shrink-0 items-center gap-1 border-b border-white/[0.08] bg-[#101015] px-3 py-2">
        <button
          type="button"
          onClick={() => setTab('create')}
          className={`h-8 rounded-lg px-3 text-xs font-medium cursor-pointer ${
            tab === 'create' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:bg-white/[0.08]'
          }`}
        >
          新規作成
        </button>
        <button
          type="button"
          onClick={() => setTab('open')}
          className={`h-8 rounded-lg px-3 text-xs font-medium cursor-pointer ${
            tab === 'open' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:bg-white/[0.08]'
          }`}
        >
          IDで開く
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {err && (
          <div className="mx-auto mb-3 max-w-2xl rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">
            {err}
          </div>
        )}

        {tab === 'create' ? (
          <form onSubmit={handleCreate} className="mx-auto max-w-2xl space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="タイトル（任意）"
                className="sm:col-span-2 h-9 rounded-lg border border-white/10 bg-[#121217] px-3 text-xs text-white outline-none focus:border-[#DC2626]"
              />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="h-9 rounded-lg border border-white/10 bg-[#121217] px-2.5 text-xs text-white outline-none"
              >
                <option value="text">テキスト</option>
                <option value="javascript">JavaScript</option>
                <option value="html">HTML</option>
                <option value="css">CSS</option>
                <option value="json">JSON</option>
                <option value="python">Python</option>
              </select>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={11}
              required
              placeholder="共有するコードやメモを入力..."
              className="w-full rounded-xl border border-white/10 bg-[#121217] p-3.5 font-mono text-xs leading-relaxed text-[#E4E4E7] outline-none focus:border-[#DC2626]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-[#A1A1AA]">
                <select
                  value={ttlHours}
                  onChange={(e) => setTtlHours(Number(e.target.value))}
                  className="h-8 rounded-md border border-white/10 bg-[#121217] px-2 text-xs text-white outline-none"
                >
                  <option value={1}>1時間</option>
                  <option value={24}>24時間</option>
                  <option value={168}>7日間</option>
                </select>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={burnAfterRead}
                    onChange={(e) => setBurnAfterRead(e.target.checked)}
                    className="accent-[#DC2626]"
                  />
                  1回閲覧で自動削除
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                共有URL発行
              </button>
            </div>

            {createdId && (
              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#121217] px-3 py-2.5 text-xs">
                <code className="flex-1 truncate text-[#FCA5A5]">{`${window.location.origin}/#paste/${createdId}`}</code>
                <button
                  type="button"
                  onClick={() => copyText(`${window.location.origin}/#paste/${createdId}`)}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded bg-[#DC2626] px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? '済' : 'コピー'}
                </button>
              </div>
            )}
          </form>
        ) : (
          <div className="mx-auto max-w-2xl space-y-4">
            <form onSubmit={handleOpen} className="flex gap-2">
              <input
                type="text"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                placeholder="ペーストIDを入力..."
                className="h-9 flex-1 rounded-lg border border-white/10 bg-[#121217] px-3 text-xs text-white outline-none focus:border-[#DC2626]"
              />
              <button
                type="submit"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#DC2626] px-3.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                取得
              </button>
            </form>
            {loaded && (
              <div className="rounded-xl border border-white/[0.08] bg-[#121217] overflow-hidden">
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-white">{loaded.title}</span>
                    <span className="ml-2 text-[#71717A] tabular-nums">
                      {loaded.language} · 閲覧 {loaded.views}回
                      {loaded.burnAfterRead ? ' · 閲覧後削除済' : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(loaded.content)}
                    className="inline-flex h-7 items-center gap-1 rounded border border-white/10 px-2.5 text-[11px] text-white hover:bg-white/10 cursor-pointer"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    コピー
                  </button>
                </div>
                <pre className="max-h-[420px] overflow-auto p-4 font-mono text-xs leading-relaxed text-[#E4E4E7] whitespace-pre-wrap break-words">
                  {loaded.content}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
