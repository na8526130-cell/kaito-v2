import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  deleteStoreApp,
  listLogs,
  listReports,
  listStoreApps,
  ownerListUsers,
  ownerUpdateUser,
  resolveReport,
} from '../api';
import { ROLE_LABELS } from '../registry';
import type { OsLogEntry, OsReport, OsRole, OsStoreApp, OsUser } from '../types';

interface KaitoOwnerConsoleProps {
  token: string;
  user: OsUser;
  onChanged: () => void;
}

type ConsoleTab = 'reports' | 'logs' | 'apps' | 'users';

export default function KaitoOwnerConsole({ token, user, onChanged }: KaitoOwnerConsoleProps) {
  const isOwner = user.role === 'owner';
  const canDeleteApp = user.role === 'owner' || user.role === 'admin';

  const [tab, setTab] = useState<ConsoleTab>('reports');
  const [reports, setReports] = useState<OsReport[]>([]);
  const [logs, setLogs] = useState<OsLogEntry[]>([]);
  const [apps, setApps] = useState<OsStoreApp[]>([]);
  const [users, setUsers] = useState<OsUser[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const loadTab = async (t: ConsoleTab) => {
    setErr('');
    try {
      if (t === 'reports') setReports(await listReports(token));
      if (t === 'logs') setLogs(await listLogs(token));
      if (t === 'apps' && canDeleteApp) setApps(await listStoreApps(token, 'new', ''));
      if (t === 'users' && isOwner) setUsers(await ownerListUsers(token));
    } catch (e) {
      setErr(e instanceof Error ? e.message : '取得に失敗しました。');
    }
  };

  useEffect(() => {
    void loadTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, token]);

  const tabs: Array<{ id: ConsoleTab; label: string; show: boolean }> = [
    { id: 'reports', label: '報告対応', show: true },
    { id: 'logs', label: 'ユーザーログ', show: true },
    { id: 'apps', label: 'アプリ管理', show: canDeleteApp },
    { id: 'users', label: 'ユーザー管理', show: isOwner },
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
                }}
                className={`h-8 shrink-0 rounded-lg px-3 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  tab === t.id ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:bg-white/[0.08]'
                }`}
              >
                {t.label}
              </button>
            ))}
        </div>
        <span className="text-[11px] text-[#71717A]">権限: {ROLE_LABELS[user.role]}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
        {err && <div className="rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">{err}</div>}
        {msg && <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</div>}

        {tab === 'reports' && (
          <div className="space-y-2.5">
            {reports.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#71717A]">現在報告はありません。</div>
            ) : (
              reports.map((r) => (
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
                      onClick={async () => {
                        await resolveReport(token, r.id, 'resolved', '対応済み');
                        setMsg('対応済みに更新しました。');
                        await loadTab('reports');
                      }}
                      className="h-7 rounded bg-[#DC2626] px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      対応済
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await resolveReport(token, r.id, 'dismissed', '問題なし');
                        setMsg('却下しました。');
                        await loadTab('reports');
                      }}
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

        {tab === 'logs' && (
          <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#121217]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] text-[11px] text-[#71717A]">
                <tr>
                  <th className="px-3 py-2">実行者</th>
                  <th className="px-3 py-2">操作</th>
                  <th className="px-3 py-2">対象</th>
                  <th className="px-3 py-2">詳細</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-3 py-2 text-white">{l.actorId}</td>
                    <td className="px-3 py-2 text-[#FCA5A5]">{l.action}</td>
                    <td className="px-3 py-2 text-[#D4D4D8]">{l.target}</td>
                    <td className="px-3 py-2 text-[#71717A]">{l.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'apps' && canDeleteApp && (
          <div className="space-y-2">
            {apps.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#121217] px-4 py-3 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-white">{a.name}</div>
                  <div className="text-[11px] text-[#71717A]">
                    作者: {a.authorName} · {a.downloads} DL
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteStoreApp(token, a.id);
                    setMsg(`「${a.name}」を削除しました。`);
                    await loadTab('apps');
                    onChanged();
                  }}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#DC2626]/40 px-3 text-xs text-[#FCA5A5] hover:bg-[#DC2626] hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  削除
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'users' && isOwner && (
          <div className="space-y-2">
            {users.map((u) => (
              <div key={u.userId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#121217] px-4 py-3 text-xs">
                <div>
                  <div className="font-semibold text-white">
                    {u.username} <span className="text-[#71717A]">({u.userId})</span>
                  </div>
                  <div className="text-[11px] text-[#A1A1AA] tabular-nums">
                    {ROLE_LABELS[u.role]} · 警告 {u.warningCount} {u.banned ? '· 停止中' : ''}
                  </div>
                </div>
                {u.role !== 'owner' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={u.role}
                      onChange={async (e) => {
                        await ownerUpdateUser(token, u.userId, {
                          role: e.target.value as Exclude<OsRole, 'owner'>,
                        });
                        setMsg(`${u.userId} の権限を変更しました。`);
                        await loadTab('users');
                      }}
                      className="h-8 rounded border border-white/10 bg-[#09090C] px-2 text-xs text-white"
                    >
                      <option value="user">ユーザー</option>
                      <option value="moderator">モデレーター</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        await ownerUpdateUser(token, u.userId, { addWarning: true });
                        setMsg(`${u.userId} に警告を付与しました。`);
                        await loadTab('users');
                      }}
                      className="h-8 rounded border border-white/15 px-2.5 text-[11px] text-[#D4D4D8] hover:bg-white/10 cursor-pointer"
                    >
                      警告
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await ownerUpdateUser(token, u.userId, {
                          banned: !u.banned,
                          banReason: !u.banned ? '利用規約違反' : '',
                        });
                        setMsg(u.banned ? `${u.userId} の停止を解除しました。` : `${u.userId} をBANしました。`);
                        await loadTab('users');
                      }}
                      className={`h-8 rounded px-2.5 text-[11px] font-semibold cursor-pointer ${
                        u.banned
                          ? 'border border-emerald-500/40 text-emerald-300'
                          : 'bg-[#DC2626] text-white'
                      }`}
                    >
                      {u.banned ? 'BAN解除' : 'BAN'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
