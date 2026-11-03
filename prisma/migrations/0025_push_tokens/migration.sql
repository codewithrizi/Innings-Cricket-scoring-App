create table if not exists push_tokens (
  token text primary key,
  "userId" text not null references users(id) on delete cascade,
  platform text not null default 'android',
  "createdAt" timestamp(3) not null default current_timestamp,
  "updatedAt" timestamp(3) not null default current_timestamp
);
create index if not exists push_tokens_user_idx on push_tokens("userId");
alter table push_tokens enable row level security;
