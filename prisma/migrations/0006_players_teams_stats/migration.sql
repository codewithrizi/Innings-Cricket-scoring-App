ALTER TABLE "users"
  ADD COLUMN "playerCode" TEXT,
  ADD COLUMN "playingRole" "PlayerSpeciality",
  ADD COLUMN "battingStyle" "BattingStyle",
  ADD COLUMN "bowlingStyle" "BowlingStyle",
  ADD COLUMN "photoUrl" TEXT;
CREATE UNIQUE INDEX "users_playerCode_key" ON "users"("playerCode");

ALTER TABLE "tournaments" ADD COLUMN "clubId" TEXT;
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "teams" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "shortName" VARCHAR(4) NOT NULL,
  "city" TEXT,
  "logoUrl" TEXT,
  "primaryColor" TEXT NOT NULL DEFAULT '#12A150',
  "ownerId" TEXT NOT NULL,
  "clubId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "teams_code_key" ON "teams"("code");
CREATE INDEX "teams_ownerId_idx" ON "teams"("ownerId");
ALTER TABLE "teams" ADD CONSTRAINT "teams_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teams" ADD CONSTRAINT "teams_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "tournament_teams" ADD COLUMN "teamId" TEXT;
ALTER TABLE "tournament_teams" ADD CONSTRAINT "tournament_teams_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "team_players" (
  "id" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "userId" TEXT,
  "displayName" TEXT NOT NULL,
  "photoUrl" TEXT,
  "speciality" "PlayerSpeciality" NOT NULL DEFAULT 'ALL_ROUNDER',
  "battingStyle" "BattingStyle" NOT NULL DEFAULT 'RIGHT_HAND',
  "bowlingStyle" "BowlingStyle" NOT NULL DEFAULT 'NONE',
  "isCaptain" BOOLEAN NOT NULL DEFAULT false,
  "inviteToken" TEXT NOT NULL,
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "team_players_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "team_players_inviteToken_key" ON "team_players"("inviteToken");
CREATE UNIQUE INDEX "team_players_teamId_userId_key" ON "team_players"("teamId", "userId");
CREATE INDEX "team_players_userId_idx" ON "team_players"("userId");
ALTER TABLE "team_players" ADD CONSTRAINT "team_players_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "team_players" ADD CONSTRAINT "team_players_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "player_stats" (
  "userId" TEXT NOT NULL,
  "matches" INTEGER NOT NULL DEFAULT 0,
  "innings" INTEGER NOT NULL DEFAULT 0,
  "notOuts" INTEGER NOT NULL DEFAULT 0,
  "runs" INTEGER NOT NULL DEFAULT 0,
  "ballsFaced" INTEGER NOT NULL DEFAULT 0,
  "fours" INTEGER NOT NULL DEFAULT 0,
  "sixes" INTEGER NOT NULL DEFAULT 0,
  "highScore" INTEGER NOT NULL DEFAULT 0,
  "fifties" INTEGER NOT NULL DEFAULT 0,
  "hundreds" INTEGER NOT NULL DEFAULT 0,
  "ducks" INTEGER NOT NULL DEFAULT 0,
  "ballsBowled" INTEGER NOT NULL DEFAULT 0,
  "runsConceded" INTEGER NOT NULL DEFAULT 0,
  "wickets" INTEGER NOT NULL DEFAULT 0,
  "maidens" INTEGER NOT NULL DEFAULT 0,
  "bestWickets" INTEGER NOT NULL DEFAULT 0,
  "bestRuns" INTEGER NOT NULL DEFAULT 0,
  "catches" INTEGER NOT NULL DEFAULT 0,
  "runOuts" INTEGER NOT NULL DEFAULT 0,
  "stumpings" INTEGER NOT NULL DEFAULT 0,
  "wins" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "player_stats_pkey" PRIMARY KEY ("userId")
);
ALTER TABLE "player_stats" ADD CONSTRAINT "player_stats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "team_players" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "player_stats" ENABLE ROW LEVEL SECURITY;
