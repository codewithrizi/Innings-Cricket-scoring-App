create table if not exists admin_logs (
  id text primary key,
  "adminId" text not null references users(id) on delete cascade,
  action text not null,
  target text not null,
  detail text,
  "createdAt" timestamp(3) not null default current_timestamp
);
create index if not exists admin_logs_created_idx on admin_logs("createdAt" desc);
alter table admin_logs enable row level security;
