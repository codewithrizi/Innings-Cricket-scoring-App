ALTER TABLE "live_matches" ADD COLUMN IF NOT EXISTS "overlayKey" TEXT, ADD COLUMN IF NOT EXISTS "overlayUnlocked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "tournaments" ADD COLUMN IF NOT EXISTS "overlayUnlocked" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS "stream_tokens" (
  "id" TEXT PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "scope" TEXT NOT NULL DEFAULT 'MATCH',
  "note" TEXT,
  "createdById" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(),
  "redeemedById" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
  "redeemedAt" TIMESTAMP(3),
  "liveMatchId" TEXT,
  "tournamentId" TEXT,
  "revoked" BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS "stream_tokens_created_idx" ON "stream_tokens"("createdAt");
ALTER TABLE "stream_tokens" ENABLE ROW LEVEL SECURITY;
