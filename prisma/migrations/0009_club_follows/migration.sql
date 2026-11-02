-- Users can follow clubs; their tournaments then show first on Home
CREATE TABLE "club_follows" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "club_follows_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "club_follows_clubId_userId_key" ON "club_follows"("clubId", "userId");
CREATE INDEX "club_follows_userId_idx" ON "club_follows"("userId");
ALTER TABLE "club_follows" ADD CONSTRAINT "club_follows_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_follows" ADD CONSTRAINT "club_follows_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "club_follows" ENABLE ROW LEVEL SECURITY;
