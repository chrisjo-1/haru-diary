-- 하루 일기장 (Neon Postgres). user_id는 "email:<users.id>" 또는 "kakao:<카카오 회원번호>" 형식.
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  pw_hash text not null,          -- pbkdf2$반복수$솔트$해시
  created_at timestamptz not null default now()
);
create table password_resets (
  token_hash text primary key,    -- 재설정 토큰의 sha256 (원문은 메일로만 보냄)
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create table entries (
  user_id text not null,
  date date not null,
  text text not null default '',
  photos text[] not null default '{}',   -- photos.id 목록
  tr jsonb not null default '{}',        -- {"en":{"src","text"},"ja":{...}}
  meta jsonb not null default '{}',      -- {"format":"normal|letter|qa","to","q"}
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);
create table photos (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  date date not null,
  mime text not null default 'image/jpeg',
  data bytea not null,
  created_at timestamptz not null default now()
);
create index photos_user on photos (user_id);
create table settings (
  user_id text primary key,
  remind_on boolean not null default false,
  remind_time text not null default '22:00' check (remind_time ~ '^\d{2}:\d{2}$'),
  remind_days int[] not null default '{0,1,2,3,4,5,6}',
  tz text not null default 'Asia/Seoul',
  pin_hash text,
  last_reminded date
);
create table push_subscriptions (
  endpoint text primary key,
  user_id text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on push_subscriptions (user_id);
create table announcements (
  id serial primary key,
  title text not null,
  body text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table holdings (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  qty numeric not null default 0,
  buy numeric not null default 0,
  cur numeric not null default 0,
  target numeric,
  memo text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index holdings_user_idx on holdings (user_id);
