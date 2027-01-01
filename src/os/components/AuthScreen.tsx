import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { KaitoOsCrest } from '../AppIcons';
import { fetchOsStats, isUsingSupabaseDirect, loginUser, registerUser } from '../api';
import type { OsStats, OsUser } from '../types';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: OsUser, totalUsers: number) => void;
  onGuestEnter: () => void;
  initialStats: OsStats | null;
}

export default function AuthScreen({ onAuthenticated, onGuestEnter, initialStats }: AuthScreenProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [stats, setStats] = useState<OsStats | null>(initialStats);
  const [userId, setUserId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchOsStats()
      .then((s) => setStats(s))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (tab === 'login') {
        const res = await loginUser(userId.trim(), password);
        onAuthenticated(res.token, res.user, res.totalUsers);
      } else {
        const res = await registerUser(userId.trim(), username.trim(), password, inviteCode.trim());
        onAuthenticated(res.token, res.user, res.totalUsers);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '認証に失敗しました。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#08080A] px-4 py-10 text-[#F4F4F5]"
      style={{
        backgroundImage: `linear-gradient(to bottom, rgba(8,8,10,0.42), rgba(8,8,10,0.68)), url('/src/assets/images/kaito_os_wallpaper_desktop_1798531514326.jpg')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="w-full max-w-[420px] rounded-2xl border border-white/18 bg-[#101016]/62 p-7 shadow-[0_28px_72px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl backdrop-saturate-150">
        <div className="flex flex-col items-center text-center">
          <KaitoOsCrest size={52} />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white font-display">
            kaito-os
          </h1>
          <div className="mt-2 flex items-center gap-2 text-xs text-[#A1A1AA] tabular-nums">
            <span>
              総登録人数:{' '}
              <strong className="font-semibold text-white">
                {stats ? `${stats.totalUsers.toLocaleString('ja-JP')}人` : '読み込み中'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>{isUsingSupabaseDirect() ? 'Supabase共有DB' : 'ローカルDB'}</span>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="アカウント操作"
          className="mt-6 grid grid-cols-2 rounded-lg bg-white/[0.05] p-1 text-xs font-semibold"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            onClick={() => {
              setTab('login');
              setError('');
            }}
            className={`h-9 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'login' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            ログイン
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'register'}
            onClick={() => {
              setTab('register');
              setError('');
            }}
            className={`h-9 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'register' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            新規登録
          </button>
        </div>

        {stats?.maintenanceMode && (
          <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {stats.maintenanceMessage || '現在メンテナンス中です。'}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="os-user-id" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
              ユーザーID
            </label>
            <input
              id="os-user-id"
              type="text"
              autoComplete="username"
              required
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="例: user_01"
              className="h-11 w-full rounded-lg border border-white/12 bg-[#09090B] px-3.5 text-sm text-white placeholder-[#52525B] outline-none transition-colors focus:border-[#DC2626]"
            />
          </div>

          {tab === 'register' && (
            <div>
              <label htmlFor="os-username" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                ユーザー名
              </label>
              <input
                id="os-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="表示名（重複不可）"
                className="h-11 w-full rounded-lg border border-white/12 bg-[#09090B] px-3.5 text-sm text-white placeholder-[#52525B] outline-none transition-colors focus:border-[#DC2626]"
              />
            </div>
          )}

          <div>
            <label htmlFor="os-password" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
              パスワード
            </label>
            <div className="relative">
              <input
                id="os-password"
                type={showPw ? 'text' : 'password'}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={tab === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6文字以上"
                className="h-11 w-full rounded-lg border border-white/12 bg-[#09090B] pl-3.5 pr-11 text-sm text-white placeholder-[#52525B] outline-none transition-colors focus:border-[#DC2626]"
              />
              <button
                type="button"
                aria-label={showPw ? 'パスワードを隠す' : 'パスワードを表示'}
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-[#71717A] hover:text-white cursor-pointer"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {tab === 'register' && stats?.inviteOnly && (
            <div>
              <label htmlFor="os-invite-code" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                招待コード（必須）
              </label>
              <input
                id="os-invite-code"
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="KAITO-XXXXXXXX"
                className="h-11 w-full rounded-lg border border-white/12 bg-[#09090B] px-3.5 font-mono text-sm text-white placeholder-[#52525B] outline-none transition-colors focus:border-[#DC2626]"
              />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {tab === 'login' ? 'ログイン' : 'アカウントを作成'}
          </button>

          <div className="pt-1">
            <button
              type="button"
              onClick={onGuestEnter}
              className="flex h-10 w-full items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-xs font-medium text-[#D4D4D8] transition-colors hover:bg-white/[0.09] hover:text-white cursor-pointer"
            >
              ゲストとして使う（登録不要）
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
