# syntax=docker/dockerfile:1
# Build from the repo root:  docker build -f apps/api/Dockerfile .
ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN npm install -g pnpm@12.29.0
WORKDIR /repo

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @dreamkit/api
COPY apps/api apps/api
RUN pnpm --filter @dreamkit/api build
# Self-contained production bundle: package.json + prod node_modules.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @dreamkit/api deploy --prod --legacy /out \
 && cp -r apps/api/dist /out/dist

FROM node:${NODE_VERSION}-slim AS runner
ENV NODE_ENV=production PORT=18000 UPLOADS_DIR=/app/public/uploads
WORKDIR /app
COPY --from=build --chown=node:node /out ./
RUN mkdir -p /app/public/uploads && chown -R node:node /app/public
USER node
EXPOSE 18000
# Pending TypeORM migrations run on boot (DB_MIGRATIONS_RUN, default true).
CMD ["node", "dist/main"]
