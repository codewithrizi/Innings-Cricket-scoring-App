alter table users add column if not exists "photoCutUrl" text;
alter table team_players add column if not exists "photoCutUrl" text;
alter table team_squad_members add column if not exists "photoCutUrl" text;
