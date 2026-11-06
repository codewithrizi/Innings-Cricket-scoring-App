alter table tournaments
  add column if not exists "registrationOpen" boolean not null default false,
  add column if not exists "entryFee" integer,
  add column if not exists "registrationDeadline" timestamp(3),
  add column if not exists "paymentMethods" jsonb,
  add column if not exists "paymentLink" text,
  add column if not exists "prizeInfo" text,
  add column if not exists "registrationNote" text,
  add column if not exists "contactPhone" text;
alter table tournament_teams
  add column if not exists "paymentStatus" text not null default 'NONE',
  add column if not exists "paymentRef" text,
  add column if not exists "paymentProofUrl" text,
  add column if not exists "selfRegistered" boolean not null default false;
