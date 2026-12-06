-- In-app purchases: Pro / Pro Plus plans, Go Live tokens and passes, free trials
alter table users
  add column if not exists "proUntil" timestamp(3),
  add column if not exists "proPlusUntil" timestamp(3),
  add column if not exists "goLiveCredits" integer not null default 0,
  add column if not exists "planCheckedAt" timestamp(3);

create table if not exists purchases (
  id text primary key,
  "userId" text not null references users(id) on delete cascade on update cascade,
  "txnId" text not null unique,
  "productId" text not null,
  "createdAt" timestamp(3) not null default current_timestamp
);
create index if not exists purchases_userid_idx on purchases("userId");

create table if not exists golive_passes (
  id text primary key,
  "userId" text not null references users(id) on delete cascade on update cascade,
  size integer not null,
  used integer not null default 0,
  "tournamentId" text,
  "purchaseId" text unique,
  "createdAt" timestamp(3) not null default current_timestamp
);
create index if not exists golive_passes_userid_idx on golive_passes("userId");

create table if not exists golive_uses (
  id text primary key,
  "userId" text not null references users(id) on delete cascade on update cascade,
  "liveMatchId" text not null unique,
  source text not null,
  "deviceId" text,
  "createdAt" timestamp(3) not null default current_timestamp
);
create index if not exists golive_uses_user_source_idx on golive_uses("userId", source);
create index if not exists golive_uses_device_source_idx on golive_uses("deviceId", source);

-- Server-only tables: no access through the public Supabase API
alter table purchases enable row level security;
alter table golive_passes enable row level security;
alter table golive_uses enable row level security;
