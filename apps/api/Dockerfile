# syntax=docker/dockerfile:1
ARG NODE_IMAGE=node:24.22.2-alpine
ARG PNPM_VERSION=12.18.0
ARG TURBO_VERSION=2.11.10

FROM ${NODE_IMAGE} AS base
ARG PNPM_VERSION
ENV TURBO_TELEMETRY_DISABLED=1 \
    pnpm_config_state_dir=/tmp/pnpm-state \
    CI=true
RUN npm install --global --no-fund --no-audit pnpm@${PNPM_VERSION}

FROM base AS prune
ARG TURBO_VERSION
WORKDIR /repo
RUN npm install --global --no-fund --no-audit turbo@${TURBO_VERSION}
COPY . .
RUN turbo prune api --docker

FROM base AS build
WORKDIR /repo
COPY --from=prune /repo/out/json/ ./
RUN pnpm install --frozen-lockfile
COPY --from=prune /repo/out/full/ ./
COPY --from=prune /repo/tsconfig.base.json ./tsconfig.base.json
RUN pnpm exec turbo run build --filter=api \
 && pnpm --filter api deploy --prod --legacy /prod/api \
 && rm -rf /prod/api/src /prod/api/test \
 && cp -r apps/api/dist /prod/api/dist

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /prod/api/package.json ./package.json
COPY --from=build --chown=node:node /prod/api/node_modules ./node_modules
COPY --from=build --chown=node:node /prod/api/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=180s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "node dist/database/run-migrations.js && exec node dist/main.js"]
