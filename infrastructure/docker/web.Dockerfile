FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.6.5 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile --filter @atmos/shared... --filter @atmos/web...

FROM deps AS build
ARG API_UPSTREAM_URL=http://api:4000
ENV API_UPSTREAM_URL=${API_UPSTREAM_URL}
ENV NEXT_OUTPUT_STANDALONE=true
COPY packages/shared ./packages/shared
COPY apps/web ./apps/web
RUN pnpm --filter @atmos/shared build && pnpm --filter @atmos/web build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static

USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
