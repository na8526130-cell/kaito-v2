-- =============================================================================
-- kaito-os Supabase (PostgreSQL + PostgREST + pgcrypto) テーブル作成 & RPC SQL
-- 特徴:
--   1. フロントエンドから直接 PostgREST RPC 経由でアクセスし、無料枠の同時接続制限に強い設計
--   2. 画像・動画本体は保存せず、テキスト設定JSONとHTML/JSコードのみ保存（月5GB枠を節約）
--   3. RLS 有効化 + password_hash は一切クライアントに返さず PostgreSQL 内で bcrypt 検証
--   4. user_id = 'kaito' はオーナー専用（初回登録でパスワード設定後に恒久ロック・重複不可）
--   5. Render複数URL・GAS のどこからアクセスしても完全に同じデータを共有
-- =============================================================================

create extension if not exists pgcrypto;
create extension if not exists citext;

-- 1. ユーザーテーブル
create table if not exists public.kaito_users (
  user_id        citext primary key,
  username       citext unique not null,
  password_hash  text not null,
  role           text not null default 'user' check (role in ('owner', 'admin', 'moderator', 'user')),
  banned         boolean not null default false,
  ban_reason     text not null default '',
  warning_count  integer not null default 0,
  preferred_mode text check (preferred_mode in ('desktop', 'mobile')),
  workspace_json jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  last_login_at  timestamptz not null default now(),
  constraint kaito_user_id_format check (user_id ~ '^[A-Za-z0-9_.-]{3,32}$')
);

-- 2. セッショントークンテーブル（SHA-256ハッシュ保存）
create table if not exists public.kaito_sessions (
  token_hash  text primary key,
  user_id     citext not null references public.kaito_users(user_id) on delete cascade,
  expires_at  timestamptz not null default (now() + interval '14 days'),
  created_at  timestamptz not null default now()
);
create index if not exists idx_kaito_sessions_user on public.kaito_sessions(user_id);

-- 3. kaito-app 公開アプリテーブル（テキスト/コードと軽量アイコン文字列のみ）
create table if not exists public.kaito_apps (
  id            text primary key default ('app-' || encode(gen_random_bytes(6), 'hex')),
  name          text not null check (char_length(name) between 2 and 40),
  description   text not null default '' check (char_length(description) <= 500),
  author_id     citext not null references public.kaito_users(user_id) on delete cascade,
  author_name   text not null,
  category      text not null default 'ツール',
  version       text not null default '1.0.0',
  icon          text not null default '',
  code          text not null check (char_length(code) <= 120000),
  is_adult      boolean not null default false,
  review_status text not null default 'approved' check (review_status in ('approved', 'rejected')),
  review_note   text not null default '',
  downloads     integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_kaito_apps_downloads on public.kaito_apps(downloads desc, created_at desc);
create index if not exists idx_kaito_apps_created on public.kaito_apps(created_at desc);

-- 4. ユーザー別インストール済みアプリ
create table if not exists public.kaito_installed_apps (
  user_id      citext not null references public.kaito_users(user_id) on delete cascade,
  app_id       text not null references public.kaito_apps(id) on delete cascade,
  version      text not null default '1.0.0',
  installed_at timestamptz not null default now(),
  primary key (user_id, app_id)
);

-- 5. kaito-studio 制作下書き
create table if not exists public.kaito_drafts (
  id          text primary key,
  author_id   citext not null references public.kaito_users(user_id) on delete cascade,
  name        text not null,
  description text not null default '',
  category    text not null default 'ツール',
  version     text not null default '1.0.0',
  icon        text not null default '',
  code        text not null default '',
  is_adult    boolean not null default false,
  updated_at  timestamptz not null default now()
);
create index if not exists idx_kaito_drafts_author on public.kaito_drafts(author_id);

-- 6. kaito-paste 一時テキスト共有
create table if not exists public.kaito_pastes (
  id              text primary key,
  title           text not null default '無題メモ',
  content         text not null check (char_length(content) <= 100000),
  language        text not null default 'text',
  author_id       text not null default 'guest',
  burn_after_read boolean not null default false,
  views           integer not null default 0,
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null
);

-- 7. kaito-short URL短縮
create table if not exists public.kaito_shorts (
  code       text primary key,
  target_url text not null check (target_url ~ '^https?://'),
  author_id  text not null default 'guest',
  clicks     integer not null default 0,
  created_at timestamptz not null default now()
);

-- 8. kaito-link リンクまとめページ
create table if not exists public.kaito_links (
  slug       citext primary key,
  author_id  citext unique not null references public.kaito_users(user_id) on delete cascade,
  title      text not null,
  bio        text not null default '',
  accent     text not null default '#dc2626',
  items      jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 9. 違反報告
create table if not exists public.kaito_reports (
  id              text primary key default ('rep-' || encode(gen_random_bytes(6), 'hex')),
  reporter_id     citext not null references public.kaito_users(user_id) on delete cascade,
  reporter_name   text not null,
  target_type     text not null check (target_type in ('app', 'user', 'content', 'other')),
  target_id       text not null default '',
  reason          text not null check (char_length(reason) <= 600),
  status          text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text not null default '',
  resolved_by     text not null default '',
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz
);

-- 10. 操作監査ログ
create table if not exists public.kaito_logs (
  id         bigserial primary key,
  actor_id   text not null,
  action     text not null,
  target     text not null default '',
  detail     text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_kaito_logs_created on public.kaito_logs(created_at desc);

-- =============================================================================
-- RLS 有効化（直接SELECT/UPDATEを遮断し、下のSECURITY DEFINER RPC経由のみ許可）
-- =============================================================================
alter table public.kaito_users          enable row level security;
alter table public.kaito_sessions       enable row level security;
alter table public.kaito_apps           enable row level security;
alter table public.kaito_installed_apps enable row level security;
alter table public.kaito_drafts         enable row level security;
alter table public.kaito_pastes         enable row level security;
alter table public.kaito_shorts         enable row level security;
alter table public.kaito_links          enable row level security;
alter table public.kaito_reports        enable row level security;
alter table public.kaito_logs           enable row level security;

-- =============================================================================
-- ヘルパー: トークンから認証済みユーザーを取得
-- =============================================================================
create or replace function public.kaito_auth_user(p_token text)
returns public.kaito_users
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users;
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;
  select u.* into v_user
  from public.kaito_sessions s
  join public.kaito_users u on u.user_id = s.user_id
  where s.token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and s.expires_at > now()
    and u.banned = false;
  return v_user;
end;
$$;

-- =============================================================================
-- 公開RPC: 統計（総登録人数は実DBから取得）
-- =============================================================================
create or replace function public.kaito_stats()
returns jsonb
language sql
security definer
set search_path = public, extensions
as $$
  select jsonb_build_object(
    'totalUsers', (select count(*)::int from public.kaito_users),
    'totalApps', (select count(*)::int from public.kaito_apps where review_status = 'approved'),
    'ownerClaimed', exists(select 1 from public.kaito_users where user_id = 'kaito')
  );
$$;

-- =============================================================================
-- 認証RPC: 新規登録（user_id='kaito' はオーナーとして初回のみ作成可）
-- =============================================================================
create or replace function public.kaito_register(
  p_user_id text,
  p_username text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_role text := 'user';
  v_token text;
  v_user public.kaito_users;
begin
  if p_user_id !~ '^[A-Za-z0-9_.-]{3,32}$' then
    raise exception 'ユーザーIDは3〜32文字の半角英数字・_・-・.で入力してください。';
  end if;
  if char_length(trim(p_username)) not between 2 and 24 then
    raise exception 'ユーザー名は2〜24文字で入力してください。';
  end if;
  if char_length(p_password) < 6 then
    raise exception 'パスワードは6文字以上で入力してください。';
  end if;
  if exists(select 1 from public.kaito_users where user_id = p_user_id) then
    raise exception 'このユーザーIDは既に使用されています。';
  end if;
  if exists(select 1 from public.kaito_users where username = trim(p_username)) then
    raise exception 'このユーザー名は既に使用されています。';
  end if;

  if lower(p_user_id) = 'kaito' then
    v_role := 'owner';
  end if;

  insert into public.kaito_users (user_id, username, password_hash, role)
  values (p_user_id, trim(p_username), crypt(p_password, gen_salt('bf')), v_role)
  returning * into v_user;

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.kaito_sessions (token_hash, user_id)
  values (encode(digest(v_token, 'sha256'), 'hex'), v_user.user_id);

  insert into public.kaito_logs (actor_id, action, target, detail)
  values (v_user.user_id::text, 'register', v_user.user_id::text, v_role);

  return jsonb_build_object(
    'token', v_token,
    'totalUsers', (select count(*)::int from public.kaito_users),
    'user', jsonb_build_object(
      'userId', v_user.user_id::text,
      'username', v_user.username::text,
      'role', v_user.role,
      'banned', v_user.banned,
      'banReason', v_user.ban_reason,
      'warningCount', v_user.warning_count,
      'preferredMode', v_user.preferred_mode,
      'workspaceJson', v_user.workspace_json,
      'createdAt', v_user.created_at,
      'lastLoginAt', v_user.last_login_at
    )
  );
end;
$$;

-- =============================================================================
-- 認証RPC: ログイン
-- =============================================================================
create or replace function public.kaito_login(
  p_user_id text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users;
  v_token text;
begin
  select * into v_user from public.kaito_users where user_id = p_user_id;
  if v_user.user_id is null or v_user.password_hash <> crypt(p_password, v_user.password_hash) then
    raise exception 'ユーザーIDまたはパスワードが正しくありません。';
  end if;
  if v_user.banned then
    raise exception 'このアカウントは利用停止されています。';
  end if;

  update public.kaito_users set last_login_at = now() where user_id = v_user.user_id;
  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.kaito_sessions (token_hash, user_id)
  values (encode(digest(v_token, 'sha256'), 'hex'), v_user.user_id);
  insert into public.kaito_logs (actor_id, action, target)
  values (v_user.user_id::text, 'login', v_user.user_id::text);

  return jsonb_build_object(
    'token', v_token,
    'totalUsers', (select count(*)::int from public.kaito_users),
    'user', jsonb_build_object(
      'userId', v_user.user_id::text,
      'username', v_user.username::text,
      'role', v_user.role,
      'banned', v_user.banned,
      'banReason', v_user.ban_reason,
      'warningCount', v_user.warning_count,
      'preferredMode', v_user.preferred_mode,
      'workspaceJson', v_user.workspace_json,
      'createdAt', v_user.created_at,
      'lastLoginAt', v_user.last_login_at
    )
  );
end;
$$;

-- =============================================================================
-- 認証RPC: セッション復元 / 保存 / ログアウト
-- =============================================================================
create or replace function public.kaito_me(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users;
  v_installed jsonb;
begin
  v_user := public.kaito_auth_user(p_token);
  if v_user.user_id is null then
    raise exception 'ログインが必要です。';
  end if;
  select coalesce(jsonb_object_agg(app_id, jsonb_build_object('version', version, 'installedAt', installed_at)), '{}'::jsonb)
    into v_installed
    from public.kaito_installed_apps where user_id = v_user.user_id;

  return jsonb_build_object(
    'totalUsers', (select count(*)::int from public.kaito_users),
    'installed', v_installed,
    'user', jsonb_build_object(
      'userId', v_user.user_id::text,
      'username', v_user.username::text,
      'role', v_user.role,
      'banned', v_user.banned,
      'banReason', v_user.ban_reason,
      'warningCount', v_user.warning_count,
      'preferredMode', v_user.preferred_mode,
      'workspaceJson', v_user.workspace_json,
      'createdAt', v_user.created_at,
      'lastLoginAt', v_user.last_login_at
    )
  );
end;
$$;

create or replace function public.kaito_save_workspace(
  p_token text,
  p_preferred_mode text default null,
  p_workspace_json jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users;
begin
  v_user := public.kaito_auth_user(p_token);
  if v_user.user_id is null then raise exception 'ログインが必要です。'; end if;
  if p_workspace_json is not null and length(p_workspace_json::text) > 32000 then
    raise exception '設定データが大きすぎます。';
  end if;
  update public.kaito_users
  set
    preferred_mode = case when p_preferred_mode in ('desktop', 'mobile') then p_preferred_mode else preferred_mode end,
    workspace_json = coalesce(p_workspace_json, workspace_json)
  where user_id = v_user.user_id
  returning * into v_user;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.kaito_logout(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  delete from public.kaito_sessions where token_hash = encode(digest(p_token, 'sha256'), 'hex');
  return jsonb_build_object('ok', true);
end;
$$;

-- =============================================================================
-- アプリストア / スタジオ RPC
-- =============================================================================
create or replace function public.kaito_list_apps(
  p_token text default '',
  p_sort text default 'new',
  p_q text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
begin
  return (
    select coalesce(jsonb_agg(row_json), '[]'::jsonb)
    from (
      select jsonb_build_object(
        'id', a.id,
        'name', a.name,
        'description', a.description,
        'authorId', a.author_id::text,
        'authorName', a.author_name,
        'category', a.category,
        'version', a.version,
        'icon', a.icon,
        'code', a.code,
        'isAdult', a.is_adult,
        'reviewStatus', a.review_status,
        'reviewNote', a.review_note,
        'downloads', a.downloads,
        'createdAt', a.created_at,
        'updatedAt', a.updated_at,
        'installedVersion', (select i.version from public.kaito_installed_apps i where i.user_id = v_user.user_id and i.app_id = a.id)
      ) as row_json
      from public.kaito_apps a
      where a.review_status = 'approved'
        and (coalesce(p_q, '') = '' or a.name ilike '%' || p_q || '%' or a.description ilike '%' || p_q || '%')
      order by
        case when p_sort = 'popular' then a.downloads end desc nulls last,
        a.created_at desc
    ) t
  );
end;
$$;

create or replace function public.kaito_publish_app(
  p_token text,
  p_id text default null,
  p_name text default '',
  p_description text default '',
  p_category text default 'ツール',
  p_version text default '1.0.0',
  p_icon text default '',
  p_code text default '',
  p_is_adult boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
  v_app public.kaito_apps;
begin
  if v_user.user_id is null then raise exception 'ログインが必要です。'; end if;
  if p_code ~* '(coinhive|cryptonight|webminer|new\s+WebSocket\s*\(|socket\.io|discord(?:app)?\.com/api/webhooks)' then
    raise exception '規約違反または危険なコードが含まれているため公開できません。';
  end if;

  if p_id is not null and exists(select 1 from public.kaito_apps where id = p_id and author_id = v_user.user_id) then
    update public.kaito_apps
    set name = p_name, description = p_description, category = p_category, version = p_version,
        icon = p_icon, code = p_code, is_adult = p_is_adult, updated_at = now()
    where id = p_id and author_id = v_user.user_id
    returning * into v_app;
  else
    insert into public.kaito_apps (name, description, author_id, author_name, category, version, icon, code, is_adult, review_note)
    values (p_name, p_description, v_user.user_id, v_user.username::text, p_category, p_version, p_icon, p_code, p_is_adult, '自動安全審査を通過しました')
    returning * into v_app;
  end if;

  insert into public.kaito_logs (actor_id, action, target, detail)
  values (v_user.user_id::text, 'app_publish', v_app.id, v_app.name);
  return jsonb_build_object('ok', true, 'id', v_app.id);
end;
$$;

create or replace function public.kaito_install_app(p_token text, p_app_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
  v_ver text;
  v_exists boolean;
begin
  if v_user.user_id is null then raise exception 'ログインが必要です。'; end if;
  select version into v_ver from public.kaito_apps where id = p_app_id and review_status = 'approved';
  if v_ver is null then raise exception 'アプリが見つかりません。'; end if;
  select exists(select 1 from public.kaito_installed_apps where user_id = v_user.user_id and app_id = p_app_id) into v_exists;
  insert into public.kaito_installed_apps (user_id, app_id, version)
  values (v_user.user_id, p_app_id, v_ver)
  on conflict (user_id, app_id) do update set version = excluded.version, installed_at = now();
  if not v_exists then
    update public.kaito_apps set downloads = downloads + 1 where id = p_app_id;
  end if;
  return jsonb_build_object('ok', true, 'version', v_ver);
end;
$$;

create or replace function public.kaito_delete_app(p_token text, p_app_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
  v_app public.kaito_apps;
begin
  if v_user.user_id is null then raise exception 'ログインが必要です。'; end if;
  select * into v_app from public.kaito_apps where id = p_app_id;
  if v_app.id is null then raise exception 'アプリが見つかりません。'; end if;
  if v_app.author_id <> v_user.user_id and v_user.role not in ('owner', 'admin') then
    raise exception 'アプリ削除権限がありません。';
  end if;
  delete from public.kaito_apps where id = p_app_id;
  insert into public.kaito_logs (actor_id, action, target, detail)
  values (v_user.user_id::text, 'app_delete', p_app_id, v_app.name);
  return jsonb_build_object('ok', true);
end;
$$;

-- =============================================================================
-- 報告 / ログ / オーナー管理 RPC（権限マトリクス厳密適用）
-- =============================================================================
create or replace function public.kaito_submit_report(
  p_token text,
  p_target_type text,
  p_target_id text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
begin
  if v_user.user_id is null then raise exception 'ログインが必要です。'; end if;
  insert into public.kaito_reports (reporter_id, reporter_name, target_type, target_id, reason)
  values (v_user.user_id, v_user.username::text, p_target_type, p_target_id, p_reason);
  insert into public.kaito_logs (actor_id, action, target, detail)
  values (v_user.user_id::text, 'report_submit', p_target_type || ':' || p_target_id, left(p_reason, 80));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.kaito_list_reports(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
begin
  if v_user.user_id is null or v_user.role not in ('owner', 'admin', 'moderator') then
    raise exception '権限がありません。';
  end if;
  return coalesce((select jsonb_agg(r order by r.created_at desc) from public.kaito_reports r), '[]'::jsonb);
end;
$$;

create or replace function public.kaito_resolve_report(
  p_token text,
  p_report_id text,
  p_status text,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
begin
  if v_user.user_id is null or v_user.role not in ('owner', 'admin', 'moderator') then
    raise exception '権限がありません。';
  end if;
  update public.kaito_reports
  set status = p_status, resolution_note = p_note, resolved_by = v_user.user_id::text, resolved_at = now()
  where id = p_report_id;
  insert into public.kaito_logs (actor_id, action, target, detail)
  values (v_user.user_id::text, 'report_update', p_report_id, p_status);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.kaito_list_logs(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
begin
  if v_user.user_id is null or v_user.role not in ('owner', 'admin', 'moderator') then
    raise exception '権限がありません。';
  end if;
  return coalesce((select jsonb_agg(l order by l.created_at desc) from (select * from public.kaito_logs order by created_at desc limit 200) l), '[]'::jsonb);
end;
$$;

create or replace function public.kaito_list_users(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
begin
  if v_user.user_id is null or v_user.role <> 'owner' then
    raise exception 'ユーザー管理はオーナー専用です。';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'userId', u.user_id::text,
      'username', u.username::text,
      'role', u.role,
      'banned', u.banned,
      'banReason', u.ban_reason,
      'warningCount', u.warning_count,
      'createdAt', u.created_at,
      'lastLoginAt', u.last_login_at
    ) order by u.created_at asc)
    from public.kaito_users u
  ), '[]'::jsonb);
end;
$$;

create or replace function public.kaito_owner_update_user(
  p_token text,
  p_target_user_id text,
  p_role text default null,
  p_banned boolean default null,
  p_ban_reason text default '',
  p_add_warning boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.kaito_users := public.kaito_auth_user(p_token);
begin
  if v_user.user_id is null or v_user.role <> 'owner' then
    raise exception 'ユーザー管理はオーナー専用です。';
  end if;
  if lower(p_target_user_id) = 'kaito' then
    raise exception 'オーナー自身は変更できません。';
  end if;
  update public.kaito_users
  set
    role = case when p_role in ('admin', 'moderator', 'user') then p_role else role end,
    banned = coalesce(p_banned, banned),
    ban_reason = case when p_banned is not null then p_ban_reason else ban_reason end,
    warning_count = warning_count + case when p_add_warning then 1 else 0 end
  where user_id = p_target_user_id;

  if p_banned = true then
    delete from public.kaito_sessions where user_id = p_target_user_id;
  end if;
  insert into public.kaito_logs (actor_id, action, target, detail)
  values (v_user.user_id::text, 'owner_update_user', p_target_user_id, coalesce(p_role, '') || ' ' || coalesce(p_banned::text, ''));
  return jsonb_build_object('ok', true);
end;
$$;

-- anon / authenticated ロールに RPC 実行権限のみ付与（テーブル直接操作は拒否）
grant usage on schema public to anon, authenticated;
grant execute on function public.kaito_stats() to anon, authenticated;
grant execute on function public.kaito_register(text, text, text) to anon, authenticated;
grant execute on function public.kaito_login(text, text) to anon, authenticated;
grant execute on function public.kaito_me(text) to anon, authenticated;
grant execute on function public.kaito_save_workspace(text, text, jsonb) to anon, authenticated;
grant execute on function public.kaito_logout(text) to anon, authenticated;
grant execute on function public.kaito_list_apps(text, text, text) to anon, authenticated;
grant execute on function public.kaito_publish_app(text, text, text, text, text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.kaito_install_app(text, text) to anon, authenticated;
grant execute on function public.kaito_delete_app(text, text) to anon, authenticated;
grant execute on function public.kaito_submit_report(text, text, text, text) to anon, authenticated;
grant execute on function public.kaito_list_reports(text) to anon, authenticated;
grant execute on function public.kaito_resolve_report(text, text, text, text) to anon, authenticated;
grant execute on function public.kaito_list_logs(text) to anon, authenticated;
grant execute on function public.kaito_list_users(text) to anon, authenticated;
grant execute on function public.kaito_owner_update_user(text, text, text, boolean, text, boolean) to anon, authenticated;
