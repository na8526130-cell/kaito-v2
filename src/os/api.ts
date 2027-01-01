import type {
  OsDeviceMode,
  OsDraft,
  OsInviteCode,
  OsLogEntry,
  OsReport,
  OsRole,
  OsStats,
  OsStoreApp,
  OsSystemSettings,
  OsUser,
  OsWorkspaceSettings,
} from './types';

// Local-only keys (zero image blobs ever sent to Supabase free tier)
const WALLPAPER_KEY = 'kaito_os_wallpaper_local_v1';
const TERMS_KEY = 'kaito_os_terms_accepted_v1';
const SUPABASE_CONFIG_KEY = 'kaito_os_supabase_cfg_v1';

interface SupabaseCfg {
  url: string;
  anonKey: string;
}

export function getSupabaseConfig(): SupabaseCfg | null {
  const envUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const envKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (envUrl && envKey) return { url: envUrl, anonKey: envKey };
  try {
    const raw = window.localStorage.getItem(SUPABASE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseCfg>;
      if (parsed.url && parsed.anonKey) {
        return { url: parsed.url.trim().replace(/\/+$/, ''), anonKey: parsed.anonKey.trim() };
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveSupabaseConfig(cfg: SupabaseCfg | null): void {
  try {
    if (!cfg) {
      window.localStorage.removeItem(SUPABASE_CONFIG_KEY);
    } else {
      window.localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore
  }
}

export function isTermsAccepted(): boolean {
  try {
    return window.localStorage.getItem(TERMS_KEY) === 'accepted-v1';
  } catch {
    return false;
  }
}

export function acceptTerms(): void {
  try {
    window.localStorage.setItem(TERMS_KEY, 'accepted-v1');
  } catch {
    // ignore
  }
}

export function loadLocalWallpaper(): string {
  try {
    return window.localStorage.getItem(WALLPAPER_KEY) || '';
  } catch {
    return '';
  }
}

export function saveLocalWallpaper(dataUrl: string): void {
  try {
    if (!dataUrl) window.localStorage.removeItem(WALLPAPER_KEY);
    else window.localStorage.setItem(WALLPAPER_KEY, dataUrl);
  } catch {
    // ignore quota errors
  }
}

// Direct Supabase PostgREST RPC caller (bypasses server DB connections for high concurrency)
async function callSupabaseRpc<T>(fnName: string, body: Record<string, unknown> = {}): Promise<T> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error('Supabaseが未設定です。');
  const res = await fetch(`${cfg.url}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      (data && typeof data === 'object' && 'message' in data && String((data as { message?: unknown }).message)) ||
      `Supabaseエラー (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

async function callServer<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data && typeof data === 'object' && 'error' in data && String((data as { error?: unknown }).error)) ||
      `エラーが発生しました (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export function isUsingSupabaseDirect(): boolean {
  return Boolean(getSupabaseConfig());
}

export async function fetchOsStats(): Promise<OsStats> {
  if (getSupabaseConfig()) {
    return await callSupabaseRpc<OsStats>('kaito_stats');
  }
  return await callServer<OsStats>('/api/os/stats');
}

export async function registerUser(
  userId: string,
  username: string,
  password: string,
  inviteCode?: string,
): Promise<{ token: string; user: OsUser; totalUsers: number }> {
  if (getSupabaseConfig()) {
    return await callSupabaseRpc('kaito_register', {
      p_user_id: userId,
      p_username: username,
      p_password: password,
    });
  }
  return await callServer('/api/os/auth/register', {
    method: 'POST',
    body: JSON.stringify({ userId, username, password, ...(inviteCode ? { inviteCode } : {}) }),
  });
}

export async function loginUser(
  userId: string,
  password: string,
): Promise<{ token: string; user: OsUser; totalUsers: number }> {
  if (getSupabaseConfig()) {
    return await callSupabaseRpc('kaito_login', {
      p_user_id: userId,
      p_password: password,
    });
  }
  return await callServer('/api/os/auth/login', {
    method: 'POST',
    body: JSON.stringify({ userId, password }),
  });
}

export async function fetchMe(
  token: string,
): Promise<{ user: OsUser; installed: Record<string, { version: string; installedAt: string }>; totalUsers: number }> {
  if (getSupabaseConfig()) {
    return await callSupabaseRpc('kaito_me', { p_token: token });
  }
  return await callServer('/api/os/auth/me', {}, token);
}

export async function logoutUser(token: string): Promise<void> {
  if (getSupabaseConfig()) {
    await callSupabaseRpc('kaito_logout', { p_token: token }).catch(() => {});
    return;
  }
  await callServer('/api/os/auth/logout', { method: 'POST' }, token).catch(() => {});
}

export async function saveWorkspace(
  token: string,
  preferredMode?: OsDeviceMode,
  workspaceJson?: OsWorkspaceSettings,
): Promise<void> {
  if (getSupabaseConfig()) {
    await callSupabaseRpc('kaito_save_workspace', {
      p_token: token,
      p_preferred_mode: preferredMode ?? null,
      p_workspace_json: workspaceJson ?? null,
    });
    return;
  }
  await callServer(
    '/api/os/workspace',
    {
      method: 'PUT',
      body: JSON.stringify({ preferredMode, workspaceJson }),
    },
    token,
  );
}

export async function listStoreApps(
  token: string,
  sort: 'new' | 'popular' = 'new',
  q = '',
): Promise<OsStoreApp[]> {
  if (getSupabaseConfig()) {
    return await callSupabaseRpc<OsStoreApp[]>('kaito_list_apps', {
      p_token: token,
      p_sort: sort,
      p_q: q,
    });
  }
  const params = new URLSearchParams({ sort, q });
  const data = await callServer<{ apps: OsStoreApp[] }>(`/api/os/apps?${params}`, {}, token);
  return data.apps || [];
}

export async function publishStoreApp(
  token: string,
  payload: {
    id?: string;
    name: string;
    description: string;
    category: string;
    version: string;
    icon: string;
    code: string;
    isAdult: boolean;
  },
): Promise<{ ok: boolean; id?: string; app?: OsStoreApp }> {
  if (getSupabaseConfig()) {
    return await callSupabaseRpc('kaito_publish_app', {
      p_token: token,
      p_id: payload.id || null,
      p_name: payload.name,
      p_description: payload.description,
      p_category: payload.category,
      p_version: payload.version,
      p_icon: payload.icon,
      p_code: payload.code,
      p_is_adult: payload.isAdult,
    });
  }
  return await callServer('/api/os/apps/publish', { method: 'POST', body: JSON.stringify(payload) }, token);
}

export async function installStoreApp(token: string, appId: string): Promise<void> {
  if (getSupabaseConfig()) {
    await callSupabaseRpc('kaito_install_app', { p_token: token, p_app_id: appId });
    return;
  }
  await callServer(`/api/os/apps/${encodeURIComponent(appId)}/install`, { method: 'POST' }, token);
}

export async function uninstallStoreApp(token: string, appId: string): Promise<void> {
  if (getSupabaseConfig()) {
    return;
  }
  await callServer(`/api/os/apps/${encodeURIComponent(appId)}/install`, { method: 'DELETE' }, token);
}

export async function deleteStoreApp(token: string, appId: string): Promise<void> {
  if (getSupabaseConfig()) {
    await callSupabaseRpc('kaito_delete_app', { p_token: token, p_app_id: appId });
    return;
  }
  await callServer(`/api/os/apps/${encodeURIComponent(appId)}`, { method: 'DELETE' }, token);
}

export async function listDrafts(token: string): Promise<OsDraft[]> {
  if (getSupabaseConfig()) {
    return [];
  }
  const data = await callServer<{ drafts: OsDraft[] }>('/api/os/drafts', {}, token);
  return data.drafts || [];
}

export async function saveDraft(token: string, draft: Omit<OsDraft, 'updatedAt'>): Promise<{ id: string }> {
  if (getSupabaseConfig()) {
    return { id: draft.id };
  }
  return await callServer('/api/os/drafts', { method: 'POST', body: JSON.stringify(draft) }, token);
}

export async function deleteDraft(token: string, draftId: string): Promise<void> {
  if (getSupabaseConfig()) {
    return;
  }
  await callServer(`/api/os/drafts/${encodeURIComponent(draftId)}`, { method: 'DELETE' }, token);
}

export async function submitReport(
  token: string,
  payload: { targetType: 'app' | 'user' | 'content' | 'other'; targetId: string; reason: string },
): Promise<void> {
  if (getSupabaseConfig()) {
    await callSupabaseRpc('kaito_submit_report', {
      p_token: token,
      p_target_type: payload.targetType,
      p_target_id: payload.targetId,
      p_reason: payload.reason,
    });
    return;
  }
  await callServer('/api/os/reports', { method: 'POST', body: JSON.stringify(payload) }, token);
}

export async function listReports(token: string): Promise<OsReport[]> {
  if (getSupabaseConfig()) {
    return await callSupabaseRpc<OsReport[]>('kaito_list_reports', { p_token: token });
  }
  const data = await callServer<{ reports: OsReport[] }>('/api/os/mod/reports', {}, token);
  return data.reports || [];
}

export async function resolveReport(
  token: string,
  reportId: string,
  status: 'open' | 'resolved' | 'dismissed',
  resolutionNote: string,
): Promise<void> {
  if (getSupabaseConfig()) {
    await callSupabaseRpc('kaito_resolve_report', {
      p_token: token,
      p_report_id: reportId,
      p_status: status,
      p_note: resolutionNote,
    });
    return;
  }
  await callServer(
    `/api/os/mod/reports/${encodeURIComponent(reportId)}`,
    { method: 'PATCH', body: JSON.stringify({ status, resolutionNote }) },
    token,
  );
}

export async function listLogs(token: string): Promise<OsLogEntry[]> {
  if (getSupabaseConfig()) {
    return await callSupabaseRpc<OsLogEntry[]>('kaito_list_logs', { p_token: token });
  }
  const data = await callServer<{ logs: OsLogEntry[] }>('/api/os/mod/logs', {}, token);
  return data.logs || [];
}

export async function ownerListUsers(token: string): Promise<OsUser[]> {
  if (getSupabaseConfig()) {
    return await callSupabaseRpc<OsUser[]>('kaito_list_users', { p_token: token });
  }
  const data = await callServer<{ users: OsUser[] }>('/api/os/owner/users', {}, token);
  return data.users || [];
}

export async function ownerUpdateUser(
  token: string,
  userId: string,
  payload: {
    role?: Exclude<OsRole, 'owner'>;
    banned?: boolean;
    banReason?: string;
    addWarning?: boolean;
    suspendedHours?: number;
  },
): Promise<void> {
  if (getSupabaseConfig()) {
    await callSupabaseRpc('kaito_owner_update_user', {
      p_token: token,
      p_target_user_id: userId,
      p_role: payload.role ?? null,
      p_banned: typeof payload.banned === 'boolean' ? payload.banned : null,
      p_ban_reason: payload.banReason ?? '',
      p_add_warning: Boolean(payload.addWarning),
    });
    return;
  }
  await callServer(
    `/api/os/owner/users/${encodeURIComponent(userId)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export async function ownerForceLogout(token: string, userId: string): Promise<{ revoked: number }> {
  return await callServer(
    `/api/os/owner/users/${encodeURIComponent(userId)}/force-logout`,
    { method: 'POST' },
    token,
  );
}

export async function ownerUpdateAppStatus(
  token: string,
  appId: string,
  reviewStatus: 'approved' | 'hidden' | 'rejected',
  reviewNote = '',
): Promise<void> {
  await callServer(
    `/api/os/owner/apps/${encodeURIComponent(appId)}`,
    { method: 'PATCH', body: JSON.stringify({ reviewStatus, reviewNote }) },
    token,
  );
}

export async function listAllStoreAppsForMod(token: string): Promise<OsStoreApp[]> {
  const data = await callServer<{ apps: OsStoreApp[] }>('/api/os/apps?all=1&sort=new', {}, token);
  return data.apps || [];
}

export async function ownerGetSettings(token: string): Promise<OsSystemSettings> {
  const data = await callServer<{ settings: OsSystemSettings }>('/api/os/owner/settings', {}, token);
  return data.settings;
}

export async function ownerUpdateSettings(
  token: string,
  payload: Partial<OsSystemSettings>,
): Promise<OsSystemSettings> {
  const data = await callServer<{ settings: OsSystemSettings }>(
    '/api/os/owner/settings',
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
  return data.settings;
}

export async function ownerListInvites(token: string): Promise<OsInviteCode[]> {
  const data = await callServer<{ invites: OsInviteCode[] }>('/api/os/owner/invites', {}, token);
  return data.invites || [];
}

export async function ownerCreateInvite(
  token: string,
  payload: { maxUses: number; note: string },
): Promise<OsInviteCode> {
  const data = await callServer<{ invite: OsInviteCode }>(
    '/api/os/owner/invites',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
  return data.invite;
}

export async function ownerRevokeInvite(token: string, code: string): Promise<void> {
  await callServer(`/api/os/owner/invites/${encodeURIComponent(code)}`, { method: 'DELETE' }, token);
}
