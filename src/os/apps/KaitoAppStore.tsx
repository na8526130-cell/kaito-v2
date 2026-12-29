import React, { useEffect, useState } from 'react';
import { Download, Flag, Play, Search, ShieldAlert, Trash2, TrendingUp } from 'lucide-react';
import { OsAppIcon } from '../AppIcons';
import {
  deleteStoreApp,
  installStoreApp,
  listStoreApps,
  submitReport,
  uninstallStoreApp,
} from '../api';
import type { OsStoreApp, OsUser } from '../types';

interface KaitoAppStoreProps {
  token: string;
  user: OsUser;
  isGuest?: boolean;
  onRequireLogin?: () => void;
  onChanged: () => void;
  onLaunchCustomApp: (app: OsStoreApp) => void;
  onAgeVerify: () => void;
}

export default function KaitoAppStore({
  token,
  user,
  isGuest = false,
  onRequireLogin,
  onChanged,
  onLaunchCustomApp,
  onAgeVerify,
}: KaitoAppStoreProps) {
  const [tab, setTab] = useState<'new' | 'popular' | 'installed'>('new');
  const [q, setQ] = useState('');
  const [apps, setApps] = useState<OsStoreApp[]>([]);
  const [selected, setSelected] = useState<OsStoreApp | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');

  const load = async (nextSort: 'new' | 'popular' = tab === 'popular' ? 'popular' : 'new', query = q) => {
    setLoading(true);
    setErr('');
    try {
      const list = await listStoreApps(token, nextSort, query);
      setApps(list);
      if (selected) {
        const refreshed = list.find((a) => a.id === selected.id) || null;
        setSelected(refreshed);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'アプリ一覧の取得に失敗しました。');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(tab === 'popular' ? 'popular' : 'new', q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, token]);

  const displayed = tab === 'installed' ? apps.filter((a) => Boolean(a.installedVersion)) : apps;
  const canDelete = (a: OsStoreApp) =>
    !isGuest && (a.authorId.toLowerCase() === user.userId.toLowerCase() || user.role === 'owner' || user.role === 'admin');

  const handleInstall = async (app: OsStoreApp) => {
    if (isGuest) {
      onRequireLogin?.();
      return;
    }
    setErr('');
    setMsg('');
    try {
      await installStoreApp(token, app.id);
      setMsg(`「${app.name}」をインストールしました。`);
      await load();
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'インストールに失敗しました。');
    }
  };

  const handleUninstall = async (app: OsStoreApp) => {
    if (isGuest) return;
    await uninstallStoreApp(token, app.id);
    setMsg(`「${app.name}」を削除しました。`);
    await load();
    onChanged();
  };

  const handleDelete = async (app: OsStoreApp) => {
    setErr('');
    try {
      await deleteStoreApp(token, app.id);
      setSelected(null);
      setMsg(`「${app.name}」をストアから削除しました。`);
      await load();
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '削除に失敗しました。');
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !reportReason.trim()) return;
    if (isGuest) {
      onRequireLogin?.();
      return;
    }
    try {
      await submitReport(token, { targetType: 'app', targetId: selected.id, reason: reportReason.trim() });
      setReportOpen(false);
      setReportReason('');
      setMsg('報告を送信しました。運営が確認します。');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '報告送信に失敗しました。');
    }
  };

  const isAdultBlurred = (a: OsStoreApp) => a.isAdult && !user.workspaceJson?.ageVerified;

  return (
    <div className="flex h-full flex-col bg-[#0A0A0E] text-[#F4F4F5]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#101015] px-4 py-3">
        <div className="flex items-center gap-1">
          {[
            { id: 'new', label: '新着' },
            { id: 'popular', label: 'ランキング' },
            { id: 'installed', label: '導入済' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id as 'new' | 'popular' | 'installed');
                setSelected(null);
              }}
              className={`h-8 rounded-lg px-3 text-xs font-medium cursor-pointer whitespace-nowrap ${
                tab === t.id ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:bg-white/[0.08]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSelected(null);
            void load(tab === 'popular' ? 'popular' : 'new', q);
          }}
          className="flex items-center gap-1.5"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="アプリ検索..."
              className="h-8 w-44 rounded-lg border border-white/10 bg-[#09090C] pl-8 pr-2.5 text-xs text-white outline-none focus:border-[#DC2626]"
            />
          </div>
        </form>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {err && <div className="mb-3 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">{err}</div>}
        {msg && <div className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</div>}

        {selected ? (
          <div className="mx-auto max-w-2xl space-y-5">
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setReportOpen(false);
              }}
              className="text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              ← 一覧へ戻る
            </button>

            <div className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-[#121217] p-5 sm:flex-row sm:items-start">
              <div className={isAdultBlurred(selected) ? 'blur-md' : ''}>
                <OsAppIcon appId={`custom:${selected.id}`} size={68} customIcon={selected.icon} />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-white">{selected.name}</h2>
                  {selected.isAdult && (
                    <span className="rounded bg-[#DC2626]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#FCA5A5]">
                      18+
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#71717A] tabular-nums">
                  {selected.authorName} · {selected.category} · v{selected.version} · {selected.downloads} DL
                </div>
                <p className="pt-2 text-xs leading-relaxed text-[#D4D4D8] whitespace-pre-wrap">
                  {isAdultBlurred(selected) ? '成人向けコンテンツのため警告解除後に詳細を確認できます。' : selected.description || '説明なし'}
                </p>
              </div>
            </div>

            {isAdultBlurred(selected) && (
              <div className="rounded-xl border border-[#DC2626]/40 bg-[#1A0D0E] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#FCA5A5]">
                  <ShieldAlert className="h-4 w-4" />
                  成人向けコンテンツの事前警告
                </div>
                <p className="text-xs text-[#D4D4D8]">
                  このアプリには成人向け要素が含まれます。18歳以上の方のみ表示・起動してください。
                </p>
                <button
                  type="button"
                  onClick={onAgeVerify}
                  className="h-8 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white cursor-pointer"
                >
                  18歳以上です（モザイクを解除）
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {selected.installedVersion ? (
                <>
                  <button
                    type="button"
                    disabled={isAdultBlurred(selected)}
                    onClick={() => onLaunchCustomApp(selected)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    起動する
                  </button>
                  {selected.installedVersion !== selected.version && (
                    <button
                      type="button"
                      onClick={() => handleInstall(selected)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
                    >
                      更新 (v{selected.version})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleUninstall(selected)}
                    className="h-9 rounded-lg border border-white/10 px-3 text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
                  >
                    アンインストール
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={isAdultBlurred(selected)}
                  onClick={() => handleInstall(selected)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  インストール
                </button>
              )}

              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 px-3 text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5" />
                報告
              </button>

              {canDelete(selected) && (
                <button
                  type="button"
                  onClick={() => handleDelete(selected)}
                  className="ml-auto inline-flex h-9 items-center gap-1 rounded-lg border border-[#DC2626]/40 px-3 text-xs text-[#FCA5A5] hover:bg-[#DC2626] hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  ストア削除
                </button>
              )}
            </div>

            {reportOpen && (
              <form onSubmit={handleReport} className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-2.5">
                <div className="text-xs font-semibold text-white">違反報告を送信</div>
                <textarea
                  required
                  rows={3}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="規約違反や問題の内容を記入..."
                  className="w-full rounded-lg border border-white/10 bg-[#09090C] p-2.5 text-xs text-white outline-none focus:border-[#DC2626]"
                />
                <button type="submit" className="h-8 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white cursor-pointer">
                  送信
                </button>
              </form>
            )}

            <div className="rounded-lg border border-white/[0.06] bg-[#101014] px-3.5 py-2.5 text-[11px] text-[#71717A]">
              審査状況: {selected.reviewNote || '自動安全審査通過済み（サンドボックス実行）'}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl">
            {loading ? (
              <div className="py-16 text-center text-xs text-[#71717A]">読み込み中...</div>
            ) : displayed.length === 0 ? (
              <div className="rounded-xl border border-white/[0.06] bg-[#121217] py-16 text-center text-xs text-[#71717A]">
                {tab === 'installed'
                  ? 'まだインストールされたアプリはありません。'
                  : 'まだ公開アプリがありません。kaito-studio から最初のアプリを公開できます。'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {displayed.map((a, idx) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSelected(a)}
                    className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#121217] p-3.5 text-left transition-colors hover:border-[#DC2626]/40 hover:bg-[#17171E] cursor-pointer"
                  >
                    <div className={`shrink-0 ${isAdultBlurred(a) ? 'blur-sm' : ''}`}>
                      <OsAppIcon appId={`custom:${a.id}`} size={48} customIcon={a.icon} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {tab === 'popular' && (
                          <span className="text-[11px] font-bold text-[#DC2626] tabular-nums">#{idx + 1}</span>
                        )}
                        <span className="truncate text-sm font-semibold text-white">{a.name}</span>
                        {a.isAdult && (
                          <span className="shrink-0 rounded bg-[#DC2626]/20 px-1 text-[9px] font-bold text-[#FCA5A5]">
                            18+
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[#71717A]">{a.authorName}</div>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#A1A1AA] tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <TrendingUp className="h-3 w-3 text-[#71717A]" />
                          {a.downloads}
                        </span>
                        {a.installedVersion && <span className="text-emerald-400">導入済</span>}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
