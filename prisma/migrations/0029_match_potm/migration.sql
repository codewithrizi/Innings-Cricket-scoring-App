alter table live_matches add column if not exists potm jsonb;
create index if not exists live_matches_potm_user_idx on live_matches ((potm->>'userId'));
