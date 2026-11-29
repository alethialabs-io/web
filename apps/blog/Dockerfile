# syntax=docker/dockerfile:1
# SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
# SPDX-License-Identifier: AGPL-3.0-only
#
# Blog (Next.js + velite) self-host image. Build context = repo root:
#   docker build -f apps/blog/Dockerfile -t alethia-blog .
# Stateless — serves the prebuilt MDX blog at basePath /news (Caddy 308s the old /blog paths here).
# Copied from alethialabs-io/alethialabs (apps/blog/Dockerfile) for the move into this repo (#7969);
# production keeps running the public repo's image until step 4 switches it.

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

# ---- build: install (the shared @alethialabs/* packages come from npm) + `velite && next build` ----
FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --filter blog...
RUN pnpm --filter blog build

# ---- runner: slim standalone runtime ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
COPY --from=build --chown=nextjs:nodejs /app/apps/blog/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/apps/blog/.next/static ./apps/blog/.next/static
COPY --from=build --chown=nextjs:nodejs /app/apps/blog/public ./apps/blog/public
USER nextjs
EXPOSE 3000
ENV PORT=3000 HOSTNAME=0.0.0.0
CMD ["node", "apps/blog/server.js"]
