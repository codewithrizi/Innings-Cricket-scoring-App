-- Captains can let players score their team's tournament matches
ALTER TABLE "tournament_teams" ADD COLUMN "squadCanScore" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "team_squad_members" ADD COLUMN "canScore" BOOLEAN NOT NULL DEFAULT false;
