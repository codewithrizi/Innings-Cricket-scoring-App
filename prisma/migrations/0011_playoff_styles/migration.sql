-- Playoff style: BRACKET (semis/final), IPL (qualifier 1, eliminator, qualifier 2, final) or MANUAL
ALTER TABLE "tournaments" ADD COLUMN "playoffStyle" TEXT NOT NULL DEFAULT 'BRACKET';
-- Where the LOSER of a match goes (qualifier 1 loser plays qualifier 2)
ALTER TABLE "matches" ADD COLUMN "loserNextMatchId" TEXT;
ALTER TABLE "matches" ADD COLUMN "loserNextMatchSlot" TEXT;
