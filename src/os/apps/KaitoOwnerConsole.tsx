import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Plus,
  Search,
  Shield,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  deleteStoreApp,
  listAllStoreAppsForMod,
  listLogs,
  listReports,
  ownerCreateInvite,
  ownerForceLogout,
  ownerGetSettings,
  ownerListInvites,
  ownerListUsers,
  ownerRevokeInvite,
  ownerUpdateAppStatus,
  ownerUpdateSettings,
  ownerUpdateUser,
  resolveReport,
} from '../api';
import { OS_APPS, ROLE_LABELS } from '../registry';
import type {
  OsInviteCode,
  OsLogEntry,
  OsReport,
  OsRole,
  OsStoreApp,
  OsSystemSettings,
  OsUser,
} from '../types';

interface KaitoOwnerConsoleProps {
  token: string;
  user: OsUser;
  onChanged: () => void;
}

type ConsoleTab = 'users' | 'apps' | 'reports' | 'system' | 'invites' | 'logs';

export default function KaitoOwnerConsole({ token, user, onChanged }: KaitoOwnerConsoleProps) {
  const isOwner = user.role === 'owner';
  const canDeleteApp = user.role === 'owner' || user.role === 'admin';

  const [tab, setTab] = useState<ConsoleTab>(isOwner ? 'users' : 'reports');
  const [reports, setReports] = useState<OsReport[]>([]);
  const [reportFilter, setReportFilter] = useState<'all' | 'open' | 'resolved' | 'dismissed'>('all');
  const [logs, setLogs] = useState<OsLogEntry[]>([]);
  const [logQuery, setLogQuery] = useState('');
  const [apps, setApps] = useState<OsStoreApp[]>([]);
  const [users, setUsers] = useState<OsUser[]>([]);
  const [userQuery, setUserQuery] = useState('');
  const [settings, setSettings] = useState<OsSystemSettings>({
    maintenanceMode: false,
    maintenanceMessage: '現在メンテナンス中です。しばらくしてから再度お試しください。',
    disabledApps: [],
    inviteOnly: false,
  });
  const [invites, setInvites] = useState<OsInviteCode[]>([]);
  const [inviteMaxUses, setInviteMaxUses] = useState('1');
  const [inviteNote, setInviteNote] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const loadTab = async (t: ConsoleTab) => {
    setErr('');
    try {
      if (t === 'reports') setReports(await listReports(token));
      if (t === 'logs') setLogs(await listLogs(token));
      if (t === 'apps' && canDeleteApp) setApps(await listAllStoreAppsForMod(token));
      if (t === 'users' && isOwner) setUsers(await ownerListUsers(token));
      if (t === 'system' && canDeleteApp) setSettings(await ownerGetSettings(token));
      if (t === 'invites' && isOwner) setInvites(await ownerListInvites(token));
    } catch (e) {
      setErr(e instanceof Error ? e.message : '取得に失敗しました。');
    }
  };

  const runAction = async (fn: () => Promise<void>) => {
    setErr('');
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '操作に失敗しました。');
    }
  };

  useEffect(() => {
    void loadTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, token]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.userId.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    );
  }, [users, userQuery]);

  const filteredReports = useMemo(() => {
    if (reportFilter === 'all') return reports;
    return reports.filter((r) => r.status === reportFilter);
  }, [reports, reportFilter]);

  const filteredLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.actorId.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.detail.toLowerCase().includes(q),
    );
  }, [logs, logQuery]);

  const tabs: Array<{ id: ConsoleTab; label: string; show: boolean }> = [
    { id: 'users', label: 'ユーザー・権限', show: isOwner },
    { id: 'apps', label: '公開アプリ管理', show: canDeleteApp },
    { id: 'reports', label: '通報一覧', show: true },
    { id: 'system', label: 'メンテ・アプリ制御', show: canDeleteApp },
    { id: 'invites', label: '招待コード', show: isOwner },
    { id: 'logs', label: '監査ログ', show: true },
  ];

  return (
    <div className="flex h-full flex-col bg-[#0A0A0E] text-[#F4F4F5]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#101015] px-4 py-2.5">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {tabs
            .filter((t) => t.show)
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setMsg('');
                  setErr('');
                }}
                className={`h-8 shrink-0 rounded-lg px-3 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  tab === t.id ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:bg-white/[0.08]'
                }`}
              >
                {t.label}
              </button>
            ))}
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-[#71717A]">
          <Shield className="h-3.5 w-3.5 text-[#DC2626]" />
          権限: {ROLE_LABELS[user.role]}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
        {err && <div className="rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">{err}</div>}
        {msg && <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</div>}

        {/* Users & Roles */}
        {tab === 'users' && isOwner && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#121217] px-3 py-2">
              <Search className="h-4 w-4 text-[#71717A]" />
              <input
                type="text"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="ユーザーID・名前・権限で検索..."
                className="w-full bg-transparent text-xs text-white placeholder-[#71717A] outline-none"
              />
              <span className="shrink-0 text-[11px] text-[#71717A] tabular-nums">
                {filteredUsers.length}件
              </span>
            </div>

            {filteredUsers.map((u) => {
              const suspendedActive =
                u.suspendedUntil && Number.isFinite(Date.parse(u.suspendedUntil)) && Date.parse(u.suspendedUntil) > Date.now();
              return (
                <div key={u.userId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#121217] px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-white">
                      <span>{u.username}</span>
                      <span className="text-[#71717A]">({u.userId})</span>
                      {u.banned && (
                        <span className="rounded bg-[#DC2626]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#FCA5A5]">
                          BAN中
                        </span>
                      )}
                      {suspendedActive && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          一時停止（〜{new Date(u.suspendedUntil!).toLocaleString('ja-JP')}）
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#A1A1AA] tabular-nums">
                      {ROLE_LABELS[u.role]} · 警告 {u.warningCount}
                      {u.lastLoginAt ? ` · 最終ログイン ${new Date(u.lastLoginAt).toLocaleString('ja-JP')}` : ''}
                    </div>
                  </div>
                  {u.role !== 'owner' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={u.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as Exclude<OsRole, 'owner'>;
                          void runAction(async () => {
                            await ownerUpdateUser(token, u.userId, { role: nextRole });
                            setMsg(`${u.userId} の権限を変更しました。`);
                            await loadTab('users');
                          });
                        }}
                        className="h-8 rounded border border-white/10 bg-[#09090C] px-2 text-xs text-white"
                      >
                        <option value="user">一般ユーザー</option>
                        <option value="moderator">モデレーター</option>
                        <option value="admin">管理者</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          void runAction(async () => {
                            await ownerUpdateUser(token, u.userId, { addWarning: true });
                            setMsg(`${u.userId} に警告を付与しました。`);
                            await loadTab('users');
                          })
                        }
                        className="h-8 rounded border border-white/15 px-2.5 text-[11px] text-[#D4D4D8] hover:bg-white/10 cursor-pointer"
                      >
                        警告
                      </button>

                      {suspendedActive ? (
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              await ownerUpdateUser(token, u.userId, { suspendedHours: 0 });
                              setMsg(`${u.userId} の一時停止を解除しました。`);
                              await loadTab('users');
                            })
                          }
                          className="h-8 inline-flex items-center gap-1 rounded border border-emerald-500/40 px-2.5 text-[11px] text-emerald-300 cursor-pointer"
                        >
                          <Clock className="h-3 w-3" />
                          停止解除
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              await ownerUpdateUser(token, u.userId, { suspendedHours: 24 });
                              setMsg(`${u.userId} を24時間一時停止しました。`);
                              await loadTab('users');
                            })
                          }
                          className="h-8 inline-flex items-center gap-1 rounded border border-amber-500/40 px-2.5 text-[11px] text-amber-300 hover:bg-amber-500/15 cursor-pointer"
                        >
                          <Clock className="h-3 w-3" />
                          24h停止
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          void runAction(async () => {
                            const res = await ownerForceLogout(token, u.userId);
                            setMsg(`${u.userId} を強制ログアウトしました（${res.revoked}件失効）。`);
                          })
                        }
                        className="h-8 inline-flex items-center gap-1 rounded border border-white/15 px-2.5 text-[11px] text-[#D4D4D8] hover:bg-white/10 cursor-pointer"
                      >
                        <LogOut className="h-3 w-3" />
                        強制ログアウト
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void runAction(async () => {
                            await ownerUpdateUser(token, u.userId, {
                              banned: !u.banned,
                              banReason: !u.banned ? '利用規約違反' : '',
                            });
                            setMsg(u.banned ? `${u.userId} のBANを解除しました。` : `${u.userId} をBANしました。`);
                            await loadTab('users');
                          })
                        }
                        className={`h-8 inline-flex items-center gap-1 rounded px-2.5 text-[11px] font-semibold cursor-pointer ${
                          u.banned
                            ? 'border border-emerald-500/40 text-emerald-300'
                            : 'bg-[#DC2626] text-white'
                        }`}
                      >
                        <Ban className="h-3 w-3" />
                        {u.banned ? 'BAN解除' : 'BAN'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Apps / Content Moderation */}
        {tab === 'apps' && canDeleteApp && (
          <div className="space-y-2">
            {apps.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#71717A]">公開アプリはありません。</div>
            ) : (
              apps.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#121217] px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold text-white">{a.name}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          a.reviewStatus === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : a.reviewStatus === 'hidden'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-red-500/15 text-red-300'
                        }`}
                      >
                        {a.reviewStatus === 'approved' ? '公開中' : a.reviewStatus === 'hidden' ? '非公開' : '却下'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#71717A]">
                      作者: {a.authorName} · {a.downloads} DL · {a.category}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {a.reviewStatus !== 'approved' && (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(async () => {
                            await ownerUpdateAppStatus(token, a.id, 'approved');
                            setMsg(`「${a.name}」を承認・公開しました。`);
                            await loadTab('apps');
                            onChanged();
                          })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        承認・公開
                      </button>
                    )}
                    {a.reviewStatus !== 'hidden' && (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(async () => {
                            await ownerUpdateAppStatus(token, a.id, 'hidden');
                            setMsg(`「${a.name}」を非公開にしました。`);
                            await loadTab('apps');
                            onChanged();
                          })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-500/40 px-2.5 text-[11px] text-amber-300 hover:bg-amber-500/15 cursor-pointer"
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        非公開化
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await deleteStoreApp(token, a.id);
                          setMsg(`「${a.name}」を削除しました。`);
                          await loadTab('apps');
                          onChanged();
                        })
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DC2626]/40 px-2.5 text-[11px] text-[#FCA5A5] hover:bg-[#DC2626] hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      削除
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Reports */}
        {tab === 'reports' && (
          <div className="space-y-2.5">
            <div className="flex gap-1.5">
              {(['all', 'open', 'resolved', 'dismissed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReportFilter(st)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                    reportFilter === st ? 'bg-white/15 text-white' : 'text-[#71717A] hover:text-white'
                  }`}
                >
                  {st === 'all' ? 'すべて' : st === 'open' ? '未対応' : st === 'resolved' ? '対応済' : '却下'}
                </button>
              ))}
            </div>
            {filteredReports.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#71717A]">該当する通報はありません。</div>
            ) : (
              filteredReports.map((r) => (
                <div key={r.id} className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">
                      {r.targetType}:{r.targetId || '-'}（{r.reporterName}）
                    </span>
                    <span className="text-[11px] text-[#A1A1AA]">{r.status}</span>
                  </div>
                  <p className="text-xs text-[#D4D4D8]">{r.reason}</p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await resolveReport(token, r.id, 'resolved', '対応済み');
                          setMsg('対応済みに更新しました。');
                          await loadTab('reports');
                        })
                      }
                      className="h-7 rounded bg-[#DC2626] px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      対応済
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await resolveReport(token, r.id, 'dismissed', '問題なし');
                          setMsg('却下しました。');
                          await loadTab('reports');
                        })
                      }
                      className="h-7 rounded border border-white/15 px-2.5 text-[11px] text-[#D4D4D8] cursor-pointer"
                    >
                      却下
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* System Settings: Maintenance & App Enable/Disable */}
        {tab === 'system' && canDeleteApp && (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-amber-400" />
                  <div>
                    <div className="text-sm font-bold text-white">メンテナンスモード</div>
                    <div className="text-[11px] text-[#71717A]">
                      ONにすると管理者・オーナー以外の新規登録・ログインを停止します
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!isOwner}
                  onClick={() =>
                    void runAction(async () => {
                      const updated = await ownerUpdateSettings(token, {
                        maintenanceMode: !settings.maintenanceMode,
                        maintenanceMessage: settings.maintenanceMessage,
                      });
                      setSettings(updated);
                      setMsg(`メンテナンスモードを ${updated.maintenanceMode ? 'ON' : 'OFF'} にしました。`);
                      onChanged();
                    })
                  }
                  className={`h-8 rounded-lg px-4 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                    settings.maintenanceMode ? 'bg-amber-500 text-black' : 'border border-white/15 text-[#D4D4D8]'
                  }`}
                >
                  {settings.maintenanceMode ? 'ON（稼働中）' : 'OFF'}
                </button>
              </div>
              <input
                type="text"
                disabled={!isOwner}
                value={settings.maintenanceMessage}
                onChange={(e) => setSettings((p) => ({ ...p, maintenanceMessage: e.target.value }))}
                onBlur={() => {
                  if (!isOwner) return;
                  void runAction(async () => {
                    const updated = await ownerUpdateSettings(token, {
                      maintenanceMessage: settings.maintenanceMessage,
                    });
                    setSettings(updated);
                    setMsg('メンテナンスメッセージを保存しました。');
                    onChanged();
                  });
                }}
                placeholder="メンテナンスメッセージ"
                className="w-full rounded-lg border border-white/10 bg-[#09090C] px-3 py-2 text-xs text-white outline-none"
              />
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-3">
              <div>
                <div className="text-sm font-bold text-white">利用可能なアプリのオン／オフ制御</div>
                <div className="text-[11px] text-[#71717A]">
                  OFFにしたアプリは通常ユーザー向けランチャーで無効化されます
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {OS_APPS.map((a) => {
                  const disabled = settings.disabledApps.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      disabled={!isOwner}
                      onClick={() =>
                        void runAction(async () => {
                          const next = disabled
                            ? settings.disabledApps.filter((id) => id !== a.id)
                            : [...settings.disabledApps, a.id];
                          const updated = await ownerUpdateSettings(token, { disabledApps: next });
                          setSettings(updated);
                          setMsg(`${a.title} を ${disabled ? '有効' : '無効'} にしました。`);
                          onChanged();
                        })
                      }
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer disabled:opacity-50 ${
                        disabled
                          ? 'border-red-500/30 bg-red-500/10 text-red-200'
                          : 'border-white/[0.08] bg-[#0B0B0F] text-white'
                      }`}
                    >
                      <span className="truncate font-medium">{a.title}</span>
                      <span className={`text-[10px] font-bold ${disabled ? 'text-red-300' : 'text-emerald-300'}`}>
                        {disabled ? 'OFF' : 'ON'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Invite Codes */}
        {tab === 'invites' && isOwner && (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#DC2626]" />
                  <div>
                    <div className="text-sm font-bold text-white">招待制登録</div>
                    <div className="text-[11px] text-[#71717A]">
                      ONにすると新規アカウント登録に有効な招待コードが必須になります
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(async () => {
                      const updated = await ownerUpdateSettings(token, {
                        inviteOnly: !settings.inviteOnly,
                      });
                      setSettings(updated);
                      setMsg(`招待制登録を ${updated.inviteOnly ? 'ON' : 'OFF'} にしました。`);
                      onChanged();
                    })
                  }
                  className={`h-8 rounded-lg px-4 text-xs font-bold cursor-pointer ${
                    settings.inviteOnly ? 'bg-[#DC2626] text-white' : 'border border-white/15 text-[#D4D4D8]'
                  }`}
                >
                  {settings.inviteOnly ? 'ON（招待必須）' : 'OFF'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={inviteMaxUses}
                  onChange={(e) => setInviteMaxUses(e.target.value)}
                  className="h-8 w-24 rounded-lg border border-white/10 bg-[#09090C] px-2.5 text-xs text-white"
                  placeholder="上限回数"
                  title="0で無制限"
                />
                <input
                  type="text"
                  value={inviteNote}
                  onChange={(e) => setInviteNote(e.target.value)}
                  placeholder="メモ（例: 友だち用）"
                  className="h-8 flex-1 min-w-[140px] rounded-lg border border-white/10 bg-[#09090C] px-2.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    void runAction(async () => {
                      const parsed = inviteMaxUses.trim() === '' ? 1 : Number(inviteMaxUses);
                      const maxUses = Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 1;
                      const created = await ownerCreateInvite(token, {
                        maxUses,
                        note: inviteNote.trim(),
                      });
                      setInvites((p) => [created, ...p]);
                      setInviteNote('');
                      setMsg(`招待コード ${created.code} を発行しました。`);
                    })
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#DC2626] px-3 text-xs font-bold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  発行
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {invites.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#71717A]">招待コードはまだありません。</div>
              ) : (
                invites.map((iv) => (
                  <div key={iv.code} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#121217] px-4 py-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white">{iv.code}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            iv.active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-[#71717A]'
                          }`}
                        >
                          {iv.active ? '有効' : '無効化済'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#71717A] tabular-nums">
                        使用 {iv.usedCount}/{iv.maxUses || '∞'}
                        {iv.note ? ` · ${iv.note}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(iv.code).then(
                            () => setMsg(`${iv.code} をコピーしました。`),
                            () => setErr('コピーに失敗しました。'),
                          );
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded border border-white/15 px-2.5 text-[11px] text-[#D4D4D8] hover:bg-white/10 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        コピー
                      </button>
                      {iv.active && (
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              await ownerRevokeInvite(token, iv.code);
                              setMsg(`${iv.code} を無効化しました。`);
                              await loadTab('invites');
                            })
                          }
                          className="inline-flex h-7 items-center gap-1 rounded border border-[#DC2626]/40 px-2.5 text-[11px] text-[#FCA5A5] hover:bg-[#DC2626] hover:text-white cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          無効化
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Audit Logs */}
        {tab === 'logs' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#121217] px-3 py-2">
              <Search className="h-4 w-4 text-[#71717A]" />
              <input
                type="text"
                value={logQuery}
                onChange={(e) => setLogQuery(e.target.value)}
                placeholder="実行者・操作・対象で絞り込み..."
                className="w-full bg-transparent text-xs text-white placeholder-[#71717A] outline-none"
              />
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#121217]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] text-[11px] text-[#71717A]">
                  <tr>
                    <th className="px-3 py-2">日時</th>
                    <th className="px-3 py-2">実行者</th>
                    <th className="px-3 py-2">操作</th>
                    <th className="px-3 py-2">対象</th>
                    <th className="px-3 py-2">詳細</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 whitespace-nowrap text-[11px] text-[#71717A] tabular-nums">
                        {l.createdAt ? new Date(l.createdAt).toLocaleString('ja-JP') : '-'}
                      </td>
                      <td className="px-3 py-2 text-white">{l.actorId}</td>
                      <td className="px-3 py-2 text-[#FCA5A5]">{l.action}</td>
                      <td className="px-3 py-2 text-[#D4D4D8]">{l.target}</td>
                      <td className="px-3 py-2 text-[#71717A]">{l.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
