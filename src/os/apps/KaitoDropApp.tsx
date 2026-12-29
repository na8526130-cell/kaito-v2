import React, { useState } from 'react';
import { Check, Copy, Download, Search, Upload } from 'lucide-react';

interface KaitoDropAppProps {
  token: string;
  initialId?: string;
}

interface DropMeta {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  expiresAt: number;
  downloadUrl: string;
}

function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export default function KaitoDropApp({ token, initialId = '' }: KaitoDropAppProps) {
  const [ttlHours, setTtlHours] = useState(6);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState<{ id: string; filename: string; size: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const [lookupId, setLookupId] = useState(initialId);
  const [lookupResult, setLookupResult] = useState<DropMeta | null>(null);
  const [lookupErr, setLookupErr] = useState('');

  const handleUpload = async (file: File) => {
    setError('');
    if (file.size > 5 * 1024 * 1024) {
      setError('ファイルサイズは5MB以下にしてください。');
      return;
    }
    setUploading(true);
    try {
      const dataBase64: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const str = String(reader.result || '');
          const idx = str.indexOf(',');
          resolve(idx >= 0 ? str.slice(idx + 1) : str);
        };
        reader.onerror = () => reject(new Error('ファイル読み込みに失敗しました。'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/os/drop', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
          dataBase64,
          ttlHours,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        filename?: string;
        size?: number;
        error?: string;
      };
      if (!res.ok || !data.id) throw new Error(data.error || 'アップロードに失敗しました。');
      setUploaded({ id: data.id, filename: data.filename || file.name, size: data.size || file.size });
      setCopied(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'アップロードに失敗しました。');
    } finally {
      setUploading(false);
    }
  };

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const id = lookupId.trim().replace(/^#?drop\//, '');
    if (!id) return;
    setLookupErr('');
    setLookupResult(null);
    try {
      const res = await fetch(`/api/os/drop/${encodeURIComponent(id)}`);
      const data = (await res.json().catch(() => ({}))) as DropMeta & { error?: string };
      if (!res.ok) throw new Error(data.error || '見つかりませんでした。');
      setLookupResult(data);
    } catch (err) {
      setLookupErr(err instanceof Error ? err.message : '取得に失敗しました。');
    }
  };

  const copyShareUrl = (id: string) => {
    const shareUrl = `${window.location.origin}/#drop/${id}`;
    void navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-[#0A0A0E] p-4 text-[#F4F4F5] sm:p-6">
      <div className="mx-auto max-w-xl space-y-6">
        <div>
          <h2 className="font-display text-lg font-bold text-white">kaito-drop</h2>
          <p className="mt-1 text-xs text-[#71717A]">
            最大5MBまでのファイルを一時アップロードし、URLで共有できます（期限経過で自動削除）。
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[#A1A1AA]">
            <span>有効期限</span>
            <select
              value={ttlHours}
              onChange={(e) => setTtlHours(Number(e.target.value))}
              className="rounded-md border border-white/10 bg-[#09090C] px-2.5 py-1 text-xs text-white outline-none"
            >
              <option value={1}>1時間</option>
              <option value={6}>6時間</option>
              <option value={24}>24時間</option>
            </select>
          </div>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-white/15 bg-[#0A0A0E] px-4 py-8 text-center transition-colors hover:border-[#DC2626]/60">
            <Upload className="h-6 w-6 text-[#DC2626]" />
            <span className="mt-2 text-xs font-medium text-white">
              {uploading ? 'アップロード中...' : 'クリックしてファイルを選択（最大5MB）'}
            </span>
            <input
              type="file"
              disabled={uploading}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUpload(f);
              }}
              className="hidden"
            />
          </label>
          {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}
          {uploaded && (
            <div className="rounded-lg border border-white/10 bg-[#09090C] p-3 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-white">{uploaded.filename}</span>
                <span className="shrink-0 text-[#71717A] tabular-nums">{fmtSize(uploaded.size)}</span>
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-[#15151B] px-2 py-1 text-[#FCA5A5]">
                  {uploaded.id}
                </code>
                <button
                  type="button"
                  onClick={() => copyShareUrl(uploaded.id)}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded bg-[#DC2626] px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'コピー済' : 'URLコピー'}
                </button>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleLookup} className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-3">
          <div className="text-xs font-semibold text-white">共有IDから受け取る</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="共有IDを入力..."
              className="h-9 flex-1 rounded-lg border border-white/10 bg-[#09090C] px-3 text-xs text-white outline-none focus:border-[#DC2626]"
            />
            <button
              type="submit"
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-3 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              照会
            </button>
          </div>
          {lookupErr && <p className="text-xs text-[#FCA5A5]">{lookupErr}</p>}
          {lookupResult && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#09090C] px-3 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">{lookupResult.filename}</div>
                <div className="text-[11px] text-[#71717A] tabular-nums">{fmtSize(lookupResult.size)}</div>
              </div>
              <a
                href={lookupResult.downloadUrl}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                <Download className="h-3.5 w-3.5" />
                DL
              </a>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
