-- Clubs, public live feed, team registration review, player styles

CREATE TYPE "BattingStyle" AS ENUM ('RIGHT_HAND', 'LEFT_HAND');
CREATE TYPE "BowlingStyle" AS ENUM ('NONE', 'FAST', 'MEDIUM', 'LEG_SPIN', 'OFF_SPIN');
CREATE TYPE "TeamRegistrationStatus" AS ENUM ('INVITED', 'DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED');
CREATE TYPE "ClubRole" AS ENUM ('OWNER', 'ADMIN', 'PLAYER');

ALTER TABLE "tournament_teams"
  ADD COLUMN "registrationStatus" "TeamRegistrationStatus" NOT NULL DEFAULT 'INVITED',
  ADD COLUMN "reviewNote" TEXT,
  ADD COLUMN "submittedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedAt" TIMESTAMP(3);

ALTER TABLE "team_squad_members"
  ADD COLUMN "battingStyle" "BattingStyle" NOT NULL DEFAULT 'RIGHT_HAND',
  ADD COLUMN "bowlingStyle" "BowlingStyle" NOT NULL DEFAULT 'NONE',
  ADD COLUMN "photoUrl" TEXT;

CREATE TABLE "clubs" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "about" TEXT,
  "logoUrl" TEXT,
  "primaryColor" TEXT NOT NULL DEFAULT '#2BD47D',
  "ownerId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "clubs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "clubs_slug_key" ON "clubs"("slug");
CREATE INDEX "clubs_city_idx" ON "clubs"("city");
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "club_members" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "userId" TEXT,
  "displayName" TEXT NOT NULL,
  "photoUrl" TEXT,
  "role" "ClubRole" NOT NULL DEFAULT 'PLAYER',
  "speciality" "PlayerSpeciality" NOT NULL DEFAULT 'ALL_ROUNDER',
  "battingStyle" "BattingStyle" NOT NULL DEFAULT 'RIGHT_HAND',
  "bowlingStyle" "BowlingStyle" NOT NULL DEFAULT 'NONE',
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "club_members_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "club_members_clubId_idx" ON "club_members"("clubId");
ALTER TABLE "club_members" ADD CONSTRAINT "club_members_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_members" ADD CONSTRAINT "club_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "live_matches" (
  "id" TEXT NOT NULL,
  "tournamentId" TEXT,
  "fixtureId" TEXT,
  "title" TEXT NOT NULL,
  "ballType" TEXT NOT NULL DEFAULT 'TENNIS',
  "status" TEXT NOT NULL DEFAULT 'LIVE',
  "teamAName" TEXT NOT NULL,
  "teamAShort" TEXT NOT NULL,
  "teamBName" TEXT NOT NULL,
  "teamBShort" TEXT NOT NULL,
  "summary" JSONB NOT NULL,
  "setup" JSONB NOT NULL,
  "events" JSONB NOT NULL,
  "resultSummary" TEXT,
  "scorerKeyHash" TEXT NOT NULL,
  "scorerId" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "live_matches_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "live_matches_fixtureId_key" ON "live_matches"("fixtureId");
CREATE INDEX "live_matches_status_updatedAt_idx" ON "live_matches"("status", "updatedAt");
CREATE INDEX "live_matches_tournamentId_idx" ON "live_matches"("tournamentId");
ALTER TABLE "live_matches" ADD CONSTRAINT "live_matches_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "tournaments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "live_matches" ADD CONSTRAINT "live_matches_scorerId_fkey" FOREIGN KEY ("scorerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "clubs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "club_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "live_matches" ENABLE ROW LEVEL SECURITY;

-- Public bucket for team logos, club logos and player photos (uploads go through the server only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('media', 'media', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;
