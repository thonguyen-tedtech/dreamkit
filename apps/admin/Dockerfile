# syntax=docker/dockerfile:1
# Build from the repo root:  docker build -f apps/admin/Dockerfile .
ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@12.29.0
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @dreamkit/admin...

FROM deps AS build
# NEXT_PUBLIC_* values are inlined into the client bundle, and the /api proxy
# rewrite is resolved at build time, so these are build arguments.
ARG API_PROXY_URL=http://api:18000
ARG NEXT_PUBLIC_API_URL=
ARG NEXT_PUBLIC_UPLOADS_URL=
ARG NEXT_PUBLIC_WEB_URL=http://localhost:13000
ARG NEXT_PUBLIC_ADMIN_URL=http://localhost:13001
ENV API_PROXY_URL=$API_PROXY_URL \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_UPLOADS_URL=$NEXT_PUBLIC_UPLOADS_URL \
    NEXT_PUBLIC_WEB_URL=$NEXT_PUBLIC_WEB_URL \
    NEXT_PUBLIC_ADMIN_URL=$NEXT_PUBLIC_ADMIN_URL
COPY packages/shared packages/shared
COPY apps/admin apps/admin
RUN pnpm --filter @dreamkit/admin build

FROM node:${NODE_VERSION}-slim AS runner
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=13001 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/admin/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=build --chown=node:node /repo/apps/admin/public ./apps/admin/public
USER node
EXPOSE 13001
CMD ["node", "apps/admin/server.js"]
