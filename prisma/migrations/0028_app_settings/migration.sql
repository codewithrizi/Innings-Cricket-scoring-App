create table if not exists app_settings (
  key text primary key,
  value jsonb not null,
  "updatedAt" timestamp(3) not null default current_timestamp
);
alter table app_settings enable row level security;
