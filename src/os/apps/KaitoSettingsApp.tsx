import React, { useState } from 'react';
import { Flag, LogOut, Monitor, RotateCcw, Smartphone, Upload } from 'lucide-react';
import {
  getSupabaseConfig,
  saveLocalWallpaper,
  saveSupabaseConfig,
  submitReport,
} from '../api';
import type { OsDeviceMode, OsUser } from '../types';

interface KaitoSettingsAppProps {
  token: string;
  user: OsUser;
  isGuest?: boolean;
  mode: OsDeviceMode;
  wallpaperUrl: string;
  onChangeWallpaper: (dataUrl: string) => void;
  onChangeMode: (next: OsDeviceMode) => void;
  onLogout: () => void;
}

export default function KaitoSettingsApp({
  token,
  user,
  isGuest = false,
  mode,
  wallpaperUrl,
  onChangeWallpaper,
  onChangeMode,
  onLogout,
}: KaitoSettingsAppProps) {
  const existingCfg = getSupabaseConfig();
  const [sbUrl, setSbUrl] = useState(existingCfg?.url || '');
  const [sbKey, setSbKey] = useState(existingCfg?.anonKey || '');
  const [sbMsg, setSbMsg] = useState('');

  const [reportType, setReportType] = useState<'app' | 'user' | 'content' | 'other'>('other');
  const [reportTarget, setReportTarget] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [reportMsg, setReportMsg] = useState('');
  const [wallMsg, setWallMsg] = useState('');

  const handleWallpaperUpload = (file: File) => {
    setWallMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1600;
        const ratio = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        saveLocalWallpaper(compressed);
        onChangeWallpaper(compressed);
        setWallMsg('壁紙を変更しました（端末内保存のため通信量を消費しません）。');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSupabase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbUrl.trim() || !sbKey.trim()) {
      saveSupabaseConfig(null);
      setSbMsg('Supabase設定をクリアしました（再読み込みで反映）。');
      return;
    }
    saveSupabaseConfig({ url: sbUrl.trim(), anonKey: sbKey.trim() });
    setSbMsg('Supabase接続設定を保存しました。再読み込みするとRender/GAS間でデータが同期されます。');
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setReportMsg('報告送信にはログインが必要です。');
      return;
    }
    try {
      await submitReport(token, { targetType: reportType, targetId: reportTarget.trim(), reason: reportReason.trim() });
      setReportTarget('');
      setReportReason('');
      setReportMsg('運営へ報告を送信しました。');
    } catch (err) {
      setReportMsg(err instanceof Error ? err.message : '送信に失敗しました。');
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#0A0A0E] p-4 text-[#F4F4F5] sm:p-6">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#121217] p-4">
          <div>
            <div className="text-sm font-bold text-white">{user.username}</div>
            <div className="text-xs text-[#71717A]">
              ID: {user.userId} {isGuest ? '（ゲストモード）' : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs text-white hover:bg-[#DC2626] hover:border-[#DC2626] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {isGuest ? 'ログイン画面へ' : 'ログアウト'}
          </button>
        </div>

        {/* Display mode */}
        <section className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-3">
          <h3 className="text-xs font-semibold text-white">表示モード</h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeMode('desktop')}
              className={`flex h-11 items-center justify-center gap-2 rounded-lg border text-xs font-medium cursor-pointer ${
                mode === 'desktop'
                  ? 'border-[#DC2626] bg-[#DC2626]/20 text-white'
                  : 'border-white/10 bg-[#09090C] text-[#A1A1AA]'
              }`}
            >
              <Monitor className="h-4 w-4" />
              パソコン版
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('mobile')}
              className={`flex h-11 items-center justify-center gap-2 rounded-lg border text-xs font-medium cursor-pointer ${
                mode === 'mobile'
                  ? 'border-[#DC2626] bg-[#DC2626]/20 text-white'
                  : 'border-white/10 bg-[#09090C] text-[#A1A1AA]'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              スマホ版
            </button>
          </div>
        </section>

        {/* Local wallpaper upload */}
        <section className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-white">壁紙設定（端末内のみ保存）</h3>
            {wallpaperUrl && (
              <button
                type="button"
                onClick={() => {
                  saveLocalWallpaper('');
                  onChangeWallpaper('');
                  setWallMsg('デフォルト壁紙に戻しました。');
                }}
                className="inline-flex h-7 items-center gap-1 rounded border border-white/10 px-2 text-[11px] text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                リセット
              </button>
            )}
          </div>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C]">
            <Upload className="h-3.5 w-3.5" />
            画像を選択して変更
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleWallpaperUpload(f);
              }}
            />
          </label>
          {wallMsg && <p className="text-[11px] text-emerald-400">{wallMsg}</p>}
        </section>

        {/* Report form */}
        <section className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-3">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <Flag className="h-3.5 w-3.5 text-[#DC2626]" />
            運営へ報告
          </h3>
          <form onSubmit={handleReport} className="space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as 'app' | 'user' | 'content' | 'other')}
                className="h-9 rounded-lg border border-white/10 bg-[#09090C] px-2.5 text-xs text-white outline-none"
              >
                <option value="other">その他</option>
                <option value="app">規約違反アプリ</option>
                <option value="user">迷惑ユーザー</option>
                <option value="content">違法・危険コンテンツ</option>
              </select>
              <input
                type="text"
                value={reportTarget}
                onChange={(e) => setReportTarget(e.target.value)}
                placeholder="対象ID（任意）"
                className="h-9 rounded-lg border border-white/10 bg-[#09090C] px-3 text-xs text-white outline-none"
              />
            </div>
            <textarea
              required
              rows={2}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="報告内容..."
              className="w-full rounded-lg border border-white/10 bg-[#09090C] p-2.5 text-xs text-white outline-none"
            />
            <button type="submit" className="h-8 rounded-lg bg-white/[0.1] px-3 text-xs font-medium text-white hover:bg-white/20 cursor-pointer">
              報告を送信
            </button>
            {reportMsg && <p className="text-[11px] text-[#FCA5A5]">{reportMsg}</p>}
          </form>
        </section>

        {/* Supabase direct PostgREST config */}
        <section className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-3">
          <h3 className="text-xs font-semibold text-white">Supabase直接接続（Render複数URL・GAS同期用）</h3>
          <form onSubmit={handleSaveSupabase} className="space-y-2">
            <input
              type="url"
              value={sbUrl}
              onChange={(e) => setSbUrl(e.target.value)}
              placeholder="https://xxxx.supabase.co"
              className="h-9 w-full rounded-lg border border-white/10 bg-[#09090C] px-3 text-xs text-white outline-none"
            />
            <input
              type="text"
              value={sbKey}
              onChange={(e) => setSbKey(e.target.value)}
              placeholder="anon public key"
              className="h-9 w-full rounded-lg border border-white/10 bg-[#09090C] px-3 text-xs text-white outline-none"
            />
            <button type="submit" className="h-8 rounded-lg border border-white/15 px-3 text-xs font-medium text-white hover:bg-white/10 cursor-pointer">
              設定を保存
            </button>
            {sbMsg && <p className="text-[11px] text-emerald-400">{sbMsg}</p>}
          </form>
        </section>
      </div>
    </div>
  );
}
