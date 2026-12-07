# syntax=docker/dockerfile:1
ARG NODE_IMAGE=node:24.22.2-alpine
ARG NGINX_IMAGE=nginx:1.28.0-alpine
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
RUN turbo prune web --docker

FROM base AS build
WORKDIR /repo
COPY --from=prune /repo/out/json/ ./
RUN pnpm install --frozen-lockfile
COPY --from=prune /repo/out/full/ ./
COPY --from=prune /repo/tsconfig.base.json ./tsconfig.base.json
ENV VITE_API_URL=/api
RUN pnpm exec turbo run build --filter=web

FROM ${NGINX_IMAGE} AS runtime
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=6 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
