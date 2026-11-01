-- Innings — initial schema (mirrors prisma/schema.prisma)

CREATE TYPE "UserRole" AS ENUM ('USER', 'ORGANIZER', 'ADMIN');
CREATE TYPE "TournamentFormat" AS ENUM ('FRIENDLY_SERIES', 'SINGLE_ROUND_ROBIN', 'DOUBLE_ROUND_ROBIN', 'KNOCKOUT', 'GROUP_STAGE_KNOCKOUT');
CREATE TYPE "MatchFormat" AS ENUM ('T10', 'T20', 'ODI', 'CUSTOM');
CREATE TYPE "BallType" AS ENUM ('TENNIS', 'TAPE', 'HARD_TENNIS', 'LEATHER', 'RUBBER');
CREATE TYPE "TournamentStatus" AS ENUM ('DRAFT', 'REGISTRATION', 'ONGOING', 'COMPLETED', 'CANCELLED');
CREATE TYPE "SquadRole" AS ENUM ('TEAM_CAPTAIN', 'VICE_CAPTAIN', 'PLAYER');
CREATE TYPE "PlayerSpeciality" AS ENUM ('BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER');
CREATE TYPE "MatchStage" AS ENUM ('FRIENDLY', 'LEAGUE', 'GROUP', 'ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL', 'ELIMINATOR', 'QUALIFIER', 'THIRD_PLACE', 'FINAL');
CREATE TYPE "MatchStatus" AS ENUM ('SCHEDULED', 'LINEUPS_PENDING', 'TOSS_DONE', 'LIVE', 'INNINGS_BREAK', 'COMPLETED', 'ABANDONED');
CREATE TYPE "TossDecision" AS ENUM ('BAT', 'BOWL');
CREATE TYPE "ResultType" AS ENUM ('WIN', 'TIE', 'NO_RESULT', 'ABANDONED', 'WALKOVER');
CREATE TYPE "LineupRole" AS ENUM ('PLAYING', 'BENCH');
CREATE TYPE "ExtraType" AS ENUM ('NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY');
CREATE TYPE "DismissalType" AS ENUM ('BOWLED', 'CAUGHT', 'RUN_OUT', 'LBW', 'STUMPED', 'HIT_WICKET', 'RETIRED_OUT', 'RETIRED_HURT', 'OBSTRUCTING_FIELD', 'NET_CATCH');

CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "phone" TEXT,
    "passwordHash" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "city" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,
    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "verification_tokens" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "tournaments" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "venue" TEXT,
    "ballType" "BallType" NOT NULL DEFAULT 'TENNIS',
    "format" "TournamentFormat" NOT NULL DEFAULT 'SINGLE_ROUND_ROBIN',
    "matchFormat" "MatchFormat" NOT NULL DEFAULT 'CUSTOM',
    "status" "TournamentStatus" NOT NULL DEFAULT 'DRAFT',
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "oversPerInnings" INTEGER NOT NULL DEFAULT 8,
    "ballsPerOver" INTEGER NOT NULL DEFAULT 6,
    "maxOversPerBowler" INTEGER,
    "playersPerSide" INTEGER NOT NULL DEFAULT 11,
    "benchSize" INTEGER NOT NULL DEFAULT 4,
    "powerplayOvers" INTEGER NOT NULL DEFAULT 0,
    "lastManStands" BOOLEAN NOT NULL DEFAULT false,
    "pointsForWin" INTEGER NOT NULL DEFAULT 2,
    "pointsForTie" INTEGER NOT NULL DEFAULT 1,
    "pointsForNoResult" INTEGER NOT NULL DEFAULT 1,
    "pointsForLoss" INTEGER NOT NULL DEFAULT 0,
    "groupCount" INTEGER NOT NULL DEFAULT 1,
    "teamsAdvancingPerGroup" INTEGER NOT NULL DEFAULT 2,
    "extrasConfig" JSONB NOT NULL DEFAULT '{"wideRuns":1,"noBallRuns":1,"wideReball":true,"noBallReball":true,"freeHitOnNoBall":true,"byesAllowed":true,"legByesAllowed":true}',
    "localRules" JSONB NOT NULL DEFAULT '{"boxCricket":null,"netCatchOut":false,"minusRunsPerWicket":0,"retireAtRuns":null}',
    "organizerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tournaments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tournament_groups" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "tournament_groups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tournament_teams" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "groupId" TEXT,
    "name" TEXT NOT NULL,
    "shortName" VARCHAR(4) NOT NULL,
    "primaryColor" TEXT NOT NULL DEFAULT '#10B981',
    "logoUrl" TEXT,
    "seed" INTEGER,
    "captainInviteToken" TEXT NOT NULL,
    "captainClaimedAt" TIMESTAMP(3),
    "squadJoinToken" TEXT NOT NULL,
    "squadJoinOpen" BOOLEAN NOT NULL DEFAULT true,
    "captainId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tournament_teams_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "team_squad_members" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "userId" TEXT,
    "displayName" TEXT NOT NULL,
    "phone" TEXT,
    "role" "SquadRole" NOT NULL DEFAULT 'PLAYER',
    "speciality" "PlayerSpeciality" NOT NULL DEFAULT 'ALL_ROUNDER',
    "jerseyNumber" INTEGER,
    "isGuest" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "team_squad_members_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "matches" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT,
    "groupId" TEXT,
    "stage" "MatchStage" NOT NULL DEFAULT 'LEAGUE',
    "matchNumber" INTEGER,
    "bracketSlot" TEXT,
    "nextMatchId" TEXT,
    "nextMatchSlot" TEXT,
    "homeTeamId" TEXT,
    "awayTeamId" TEXT,
    "venue" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "matchFormat" "MatchFormat" NOT NULL DEFAULT 'CUSTOM',
    "oversPerInnings" INTEGER NOT NULL,
    "ballsPerOver" INTEGER NOT NULL DEFAULT 6,
    "maxOversPerBowler" INTEGER,
    "playersPerSide" INTEGER NOT NULL DEFAULT 11,
    "extrasConfig" JSONB,
    "localRules" JSONB,
    "status" "MatchStatus" NOT NULL DEFAULT 'SCHEDULED',
    "tossWinnerId" TEXT,
    "tossDecision" "TossDecision",
    "lineupsLockedAt" TIMESTAMP(3),
    "currentInnings" INTEGER NOT NULL DEFAULT 1,
    "resultType" "ResultType",
    "winnerTeamId" TEXT,
    "resultSummary" TEXT,
    "sharedPoints" BOOLEAN NOT NULL DEFAULT false,
    "isSuperOver" BOOLEAN NOT NULL DEFAULT false,
    "scorerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "match_lineups" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "squadMemberId" TEXT NOT NULL,
    "role" "LineupRole" NOT NULL DEFAULT 'PLAYING',
    "battingOrder" INTEGER,
    "isCaptain" BOOLEAN NOT NULL DEFAULT false,
    "isWicketKeeper" BOOLEAN NOT NULL DEFAULT false,
    "lockedAt" TIMESTAMP(3),
    CONSTRAINT "match_lineups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "match_innings" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "battingTeamId" TEXT NOT NULL,
    "bowlingTeamId" TEXT NOT NULL,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "wickets" INTEGER NOT NULL DEFAULT 0,
    "legalBalls" INTEGER NOT NULL DEFAULT 0,
    "wides" INTEGER NOT NULL DEFAULT 0,
    "noBalls" INTEGER NOT NULL DEFAULT 0,
    "byes" INTEGER NOT NULL DEFAULT 0,
    "legByes" INTEGER NOT NULL DEFAULT 0,
    "penaltyRuns" INTEGER NOT NULL DEFAULT 0,
    "target" INTEGER,
    "allOut" BOOLEAN NOT NULL DEFAULT false,
    "isComplete" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "match_innings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "match_balls" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "inningsNumber" INTEGER NOT NULL,
    "sequence" INTEGER NOT NULL,
    "overNumber" INTEGER NOT NULL,
    "ballInOver" INTEGER NOT NULL,
    "strikerId" TEXT NOT NULL,
    "nonStrikerId" TEXT NOT NULL,
    "bowlerId" TEXT NOT NULL,
    "batRuns" INTEGER NOT NULL DEFAULT 0,
    "extraType" "ExtraType" NOT NULL DEFAULT 'NONE',
    "extraRuns" INTEGER NOT NULL DEFAULT 0,
    "totalRuns" INTEGER NOT NULL DEFAULT 0,
    "isLegal" BOOLEAN NOT NULL DEFAULT true,
    "isBoundary" BOOLEAN NOT NULL DEFAULT false,
    "isFreeHit" BOOLEAN NOT NULL DEFAULT false,
    "isWicket" BOOLEAN NOT NULL DEFAULT false,
    "dismissalType" "DismissalType",
    "dismissedPlayerId" TEXT,
    "fielderId" TEXT,
    "nextBatterId" TEXT,
    "commentary" TEXT,
    "event" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "match_balls_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");
CREATE INDEX "accounts_userId_idx" ON "accounts"("userId");
CREATE UNIQUE INDEX "accounts_provider_providerAccountId_key" ON "accounts"("provider", "providerAccountId");
CREATE UNIQUE INDEX "sessions_sessionToken_key" ON "sessions"("sessionToken");
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");
CREATE UNIQUE INDEX "verification_tokens_token_key" ON "verification_tokens"("token");
CREATE UNIQUE INDEX "verification_tokens_identifier_token_key" ON "verification_tokens"("identifier", "token");
CREATE UNIQUE INDEX "tournaments_slug_key" ON "tournaments"("slug");
CREATE INDEX "tournaments_organizerId_idx" ON "tournaments"("organizerId");
CREATE INDEX "tournaments_city_idx" ON "tournaments"("city");
CREATE UNIQUE INDEX "tournament_groups_tournamentId_name_key" ON "tournament_groups"("tournamentId", "name");
CREATE UNIQUE INDEX "tournament_teams_captainInviteToken_key" ON "tournament_teams"("captainInviteToken");
CREATE UNIQUE INDEX "tournament_teams_squadJoinToken_key" ON "tournament_teams"("squadJoinToken");
CREATE INDEX "tournament_teams_captainId_idx" ON "tournament_teams"("captainId");
CREATE UNIQUE INDEX "tournament_teams_tournamentId_name_key" ON "tournament_teams"("tournamentId", "name");
CREATE INDEX "team_squad_members_userId_idx" ON "team_squad_members"("userId");
CREATE UNIQUE INDEX "team_squad_members_teamId_userId_key" ON "team_squad_members"("teamId", "userId");
CREATE INDEX "matches_tournamentId_stage_idx" ON "matches"("tournamentId", "stage");
CREATE INDEX "matches_status_idx" ON "matches"("status");
CREATE INDEX "match_lineups_matchId_teamId_idx" ON "match_lineups"("matchId", "teamId");
CREATE UNIQUE INDEX "match_lineups_matchId_squadMemberId_key" ON "match_lineups"("matchId", "squadMemberId");
CREATE UNIQUE INDEX "match_innings_matchId_number_key" ON "match_innings"("matchId", "number");
CREATE INDEX "match_balls_matchId_inningsNumber_idx" ON "match_balls"("matchId", "inningsNumber");
CREATE UNIQUE INDEX "match_balls_matchId_inningsNumber_sequence_key" ON "match_balls"("matchId", "inningsNumber", "sequence");

-- Foreign keys
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tournament_groups" ADD CONSTRAINT "tournament_groups_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tournament_teams" ADD CONSTRAINT "tournament_teams_captainId_fkey" FOREIGN KEY ("captainId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tournament_teams" ADD CONSTRAINT "tournament_teams_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tournament_teams" ADD CONSTRAINT "tournament_teams_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "tournament_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "team_squad_members" ADD CONSTRAINT "team_squad_members_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "tournament_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "team_squad_members" ADD CONSTRAINT "team_squad_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "tournament_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_homeTeamId_fkey" FOREIGN KEY ("homeTeamId") REFERENCES "tournament_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_awayTeamId_fkey" FOREIGN KEY ("awayTeamId") REFERENCES "tournament_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_tossWinnerId_fkey" FOREIGN KEY ("tossWinnerId") REFERENCES "tournament_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_winnerTeamId_fkey" FOREIGN KEY ("winnerTeamId") REFERENCES "tournament_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_scorerId_fkey" FOREIGN KEY ("scorerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_nextMatchId_fkey" FOREIGN KEY ("nextMatchId") REFERENCES "matches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "match_lineups" ADD CONSTRAINT "match_lineups_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "match_lineups" ADD CONSTRAINT "match_lineups_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "tournament_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "match_lineups" ADD CONSTRAINT "match_lineups_squadMemberId_fkey" FOREIGN KEY ("squadMemberId") REFERENCES "team_squad_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "match_innings" ADD CONSTRAINT "match_innings_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "match_innings" ADD CONSTRAINT "match_innings_battingTeamId_fkey" FOREIGN KEY ("battingTeamId") REFERENCES "tournament_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "match_innings" ADD CONSTRAINT "match_innings_bowlingTeamId_fkey" FOREIGN KEY ("bowlingTeamId") REFERENCES "tournament_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "match_balls" ADD CONSTRAINT "match_balls_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase hardening: the app talks to Postgres through Prisma (postgres role, bypasses RLS).
-- Enabling RLS with no policies blocks the public anon REST API from reading/writing these tables.
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "verification_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tournaments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tournament_groups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tournament_teams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "team_squad_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "matches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "match_lineups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "match_innings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "match_balls" ENABLE ROW LEVEL SECURITY;
