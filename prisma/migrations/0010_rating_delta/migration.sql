-- Elo change applied when the match was rated, so a reset can take it back exactly
ALTER TABLE "live_matches" ADD COLUMN "ratingDelta" DOUBLE PRECISION;
