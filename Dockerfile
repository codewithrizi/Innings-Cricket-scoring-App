# syntax=docker/dockerfile:1
#
# Innings — production image for self-hosting (Oracle Cloud ARM / any VPS).
#
# IMPORTANT: every NEXT_PUBLIC_* value is baked into the browser bundle at BUILD
# time, not read at runtime. Coolify (or `docker build`) must therefore pass them
# as build args — setting them only as runtime env vars leaves them undefined in
# the browser and silently breaks Realtime + AdMob.

############################################
# 1. deps — install node_modules once
############################################
FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
# postinstall runs `prisma generate`, so the schema has to be here already
COPY prisma ./prisma
RUN npm ci

############################################
# 2. builder — next build (standalone)
############################################
FROM node:22-bookworm-slim AS builder
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# ── Build-time values (browser bundle) ──
ARG NEXT_PUBLIC_SERVER_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_ADMOB_BANNER_ID
ARG NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID
ARG NEXT_PUBLIC_ADMOB_REWARDED_ID
ARG NEXT_PUBLIC_ADMOB_TESTING
ARG NEXT_PUBLIC_ADS_ENABLED
ARG NEXT_PUBLIC_RATES_ENABLED
ARG NEXT_PUBLIC_OVERLAY_LOCKED
ARG NEXT_PUBLIC_APP_DOWNLOAD_URL
ARG NEXT_PUBLIC_SUPPORT_EMAIL
# Optional: only needed if a page is statically rendered against the database
ARG DATABASE_URL

ENV NEXT_PUBLIC_SERVER_URL=$NEXT_PUBLIC_SERVER_URL \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_ADMOB_BANNER_ID=$NEXT_PUBLIC_ADMOB_BANNER_ID \
    NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID=$NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID \
    NEXT_PUBLIC_ADMOB_REWARDED_ID=$NEXT_PUBLIC_ADMOB_REWARDED_ID \
    NEXT_PUBLIC_ADMOB_TESTING=$NEXT_PUBLIC_ADMOB_TESTING \
    NEXT_PUBLIC_ADS_ENABLED=$NEXT_PUBLIC_ADS_ENABLED \
    NEXT_PUBLIC_RATES_ENABLED=$NEXT_PUBLIC_RATES_ENABLED \
    NEXT_PUBLIC_OVERLAY_LOCKED=$NEXT_PUBLIC_OVERLAY_LOCKED \
    NEXT_PUBLIC_APP_DOWNLOAD_URL=$NEXT_PUBLIC_APP_DOWNLOAD_URL \
    NEXT_PUBLIC_SUPPORT_EMAIL=$NEXT_PUBLIC_SUPPORT_EMAIL \
    DATABASE_URL=$DATABASE_URL \
    NEXT_OUTPUT_STANDALONE=1 \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production

RUN npm run build

############################################
# 3. runner — tiny standalone server
############################################
FROM node:22-bookworm-slim AS runner
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Next's file tracing can miss Prisma's query engine; copy it explicitly.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma/client ./node_modules/.prisma/client

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
