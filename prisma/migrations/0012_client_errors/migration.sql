-- Crash reports from phones/browsers (to find client-side errors we can't reproduce)
CREATE TABLE "client_errors" (
  "id" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "stack" TEXT,
  "url" TEXT,
  "userAgent" TEXT,
  "buildId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "client_errors_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "client_errors_createdAt_idx" ON "client_errors"("createdAt");
ALTER TABLE "client_errors" ENABLE ROW LEVEL SECURITY;
