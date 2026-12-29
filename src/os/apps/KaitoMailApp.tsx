import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Loader2, LogIn, Mail, RefreshCw, X } from 'lucide-react';

interface MailSummary {
  id: string;
  from: string;
  subject: string;
  intro: string;
  createdAt: string;
  seen: boolean;
}

interface MailDetail {
  id: string;
  from: string;
  subject: string;
  text: string;
  createdAt: string;
}

export default function KaitoMailApp() {
  const [address, setAddress] = useState('');
  const [mailToken, setMailToken] = useState('');
  const [messages, setMessages] = useState<MailSummary[]>([]);
  const [selected, setSelected] = useState<MailDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const [showLogin, setShowLogin] = useState(false);
  const [loginAddress, setLoginAddress] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const refreshInbox = async (tokenOverride?: string) => {
    const tok = tokenOverride ?? mailToken;
    if (!tok) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/os/mail/messages', {
        headers: { 'x-mail-token': tok },
      });
      const data = (await res.json().catch(() => ({}))) as { messages?: MailSummary[]; error?: string };
      if (!res.ok) throw new Error(data.error || '受信トレイ取得に失敗しました。');
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : '受信トレイ取得に失敗しました。');
    } finally {
      setLoading(false);
    }
  };

  const createInbox = async () => {
    setLoading(true);
    setError('');
    setSelected(null);
    setMessages([]);
    setShowLogin(false);
    try {
      const res = await fetch('/api/os/mail/create', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        address?: string;
        mailToken?: string;
        error?: string;
      };
      if (!res.ok || !data.address || !data.mailToken) {
        throw new Error(data.error || '一時メールを作成できませんでした。');
      }
      setAddress(data.address);
      setMailToken(data.mailToken);
      await refreshInbox(data.mailToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : '一時メール作成に失敗しました。');
      setLoading(false);
    }
  };

  const loginInbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginAddress.trim()) return;
    setLoading(true);
    setError('');
    setSelected(null);
    setMessages([]);
    try {
      const res = await fetch('/api/os/mail/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: loginAddress.trim(),
          password: loginPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        address?: string;
        mailToken?: string;
        error?: string;
      };
      if (!res.ok || !data.address || !data.mailToken) {
        throw new Error(data.error || 'ログインできませんでした。');
      }
      setAddress(data.address);
      setMailToken(data.mailToken);
      setShowLogin(false);
      setLoginPassword('');
      await refreshInbox(data.mailToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ログインに失敗しました。');
      setLoading(false);
    }
  };

  const openMessage = async (id: string) => {
    if (!mailToken) return;
    setError('');
    try {
      const res = await fetch(`/api/os/mail/message/${encodeURIComponent(id)}`, {
        headers: { 'x-mail-token': mailToken },
      });
      const data = (await res.json().catch(() => ({}))) as MailDetail & { error?: string };
      if (!res.ok) throw new Error(data.error || 'メール取得に失敗しました。');
      setSelected(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'メール取得に失敗しました。');
    }
  };

  const copyAddr = () => {
    if (!address) return;
    void navigator.clipboard.writeText(address).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="flex h-full flex-col bg-[#0A0A10]/70 text-[#F4F4F5]">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/10 bg-[#101018]/65 px-3 py-2.5 backdrop-blur-xl">
        {address ? (
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/12 bg-[#09090E]/80 px-3 py-1.5">
            <Mail className="h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
            <code className="truncate text-xs text-white">{address}</code>
            <button
              type="button"
              onClick={copyAddr}
              className="ml-auto shrink-0 text-[#A1A1AA] hover:text-white cursor-pointer"
              aria-label="アドレスをコピー"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
        ) : (
          <span className="flex-1 text-xs text-[#A1A1AA]">
            ワンクリックで一時メールを発行、または既存アドレスにログインできます。
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            setShowLogin((v) => !v);
            setError('');
          }}
          className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
            showLogin
              ? 'border-[#DC2626]/60 bg-[#DC2626]/20 text-white'
              : 'border-white/15 text-[#E4E4E7] hover:bg-white/10'
          }`}
        >
          <LogIn className="h-3.5 w-3.5" />
          ログイン
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={createInbox}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {address ? '新規発行' : 'アドレス発行'}
        </button>
        {address && (
          <button
            type="button"
            disabled={loading}
            onClick={() => refreshInbox()}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-white/15 px-2.5 text-xs text-[#E4E4E7] hover:bg-white/10 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            更新
          </button>
        )}
      </div>

      {showLogin && (
        <form
          onSubmit={loginInbox}
          className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/10 bg-[#12121A]/85 px-3 py-2.5 backdrop-blur-xl"
        >
          <input
            type="text"
            required
            value={loginAddress}
            onChange={(e) => setLoginAddress(e.target.value)}
            placeholder="アドレスまたは受信ID (例: myname@guerrillamailblock.com)"
            className="h-8 min-w-[200px] flex-1 rounded-md border border-white/12 bg-[#09090E] px-2.5 text-xs text-white placeholder-[#71717A] outline-none focus:border-[#DC2626]"
          />
          <input
            type="password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            placeholder="パスワード（mail.tm用・任意）"
            className="h-8 w-48 max-w-full rounded-md border border-white/12 bg-[#09090E] px-2.5 text-xs text-white placeholder-[#71717A] outline-none focus:border-[#DC2626]"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#DC2626] px-3 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            開く
          </button>
          <button
            type="button"
            onClick={() => setShowLogin(false)}
            aria-label="閉じる"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#A1A1AA] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {error && (
        <div className="mx-3 mt-3 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/12 px-3 py-2 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      <div className="flex flex-1 min-h-0 flex-col md:flex-row">
        {/* Inbox list (hidden on mobile while a message is open) */}
        <div
          className={`w-full md:w-72 shrink-0 overflow-y-auto border-b md:border-b-0 md:border-r border-white/[0.08] p-2 ${
            selected ? 'hidden md:block' : 'block flex-1 md:flex-none'
          }`}
        >
          {messages.length === 0 ? (
            <div className="px-3 py-10 text-center text-xs text-[#71717A]">
              {address ? 'まだ受信メールはありません。「更新」で確認できます。' : '「アドレス発行」または「ログイン」を押してください。'}
            </div>
          ) : (
            <div className="space-y-1">
              {messages.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => openMessage(m.id)}
                  className={`w-full rounded-lg p-2.5 text-left transition-colors cursor-pointer ${
                    selected?.id === m.id ? 'bg-[#DC2626]/20 border border-[#DC2626]/40' : 'hover:bg-white/[0.06] border border-transparent'
                  }`}
                >
                  <div className="truncate text-xs font-semibold text-white">{m.subject}</div>
                  <div className="mt-0.5 truncate text-[11px] text-[#71717A]">{m.from}</div>
                  {m.intro && <div className="mt-1 line-clamp-2 text-[11px] text-[#A1A1AA]">{m.intro}</div>}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Message detail pane (full screen on mobile when selected, with Back button) */}
        <div
          className={`flex-1 flex-col overflow-y-auto ${
            selected ? 'flex' : 'hidden md:flex'
          }`}
        >
          {selected ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#101018]/65 px-3 py-2 backdrop-blur-xl">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 text-xs font-medium text-white hover:bg-white/12 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  戻る
                </button>
                <span className="truncate text-[11px] text-[#A1A1AA]">差出人: {selected.from}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
                <div className="border-b border-white/[0.08] pb-3">
                  <h3 className="text-sm font-bold text-white">{selected.subject}</h3>
                  <div className="mt-1 text-xs text-[#71717A]">差出人: {selected.from}</div>
                </div>
                <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[#E4E4E7]">
                  {selected.text || '(本文なし)'}
                </pre>
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center p-4 text-xs text-[#52525B]">
              メールを選択するとここに本文を表示します。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
