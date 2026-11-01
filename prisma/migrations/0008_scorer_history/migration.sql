-- Keys of phones that scored this match earlier (they may take scoring back)
ALTER TABLE "live_matches" ADD COLUMN "scorerHistory" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
