# API image. This is the deployment unit (ADR 0004): reproducible locally, portable to any
# container host. Build context is the repository root: `docker build -f docker/api.Dockerfile .`
#
# ADR 0001: Node is pinned here to 26.15.1, exactly as in mise.toml. There is no mise inside the
# container, so both pins are kept in sync by hand — CI's "toolchain pins agree" step fails the
# day they diverge.

FROM node:26.15.1-bookworm-slim AS build
WORKDIR /app

# Yarn 4.18.0: `yarn` on npm is Yarn Classic, the modern line is @yarnpkg/cli-dist.
# Node 26 no longer ships Corepack, so the `packageManager` field is not enough here.
RUN npm install -g @yarnpkg/cli-dist@4.18.0

# One COPY per workspace manifest, so `yarn install` lands in its own layer — rebuilt when a
# manifest changes, not on every source edit. This list must mirror EVERY workspace member (the
# root package.json globs apps/*, libs/*/*, tools/*): a missing manifest makes Yarn resolve a
# different graph than the committed yarn.lock, and `--immutable` then fails with "the lockfile
# would have been modified". Keep it in sync whenever a workspace is added or removed.
COPY package.json yarn.lock .yarnrc.yml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY libs/access/domain/package.json libs/access/domain/
COPY libs/access/application/package.json libs/access/application/
COPY libs/access/infrastructure/package.json libs/access/infrastructure/
COPY libs/bibliography/domain/package.json libs/bibliography/domain/
COPY libs/bibliography/application/package.json libs/bibliography/application/
COPY libs/bibliography/infrastructure/package.json libs/bibliography/infrastructure/
COPY libs/recognition/domain/package.json libs/recognition/domain/
COPY libs/recognition/application/package.json libs/recognition/application/
COPY libs/recognition/infrastructure/package.json libs/recognition/infrastructure/
COPY libs/shared/result/package.json libs/shared/result/
COPY libs/shared/sql-migrations/package.json libs/shared/sql-migrations/
COPY libs/shared/text-match/package.json libs/shared/text-match/
COPY libs/shared/i18n/package.json libs/shared/i18n/
COPY libs/shared/ui/package.json libs/shared/ui/
COPY tools/bench/package.json tools/bench/
COPY tools/db-backup/package.json tools/db-backup/
COPY tools/site-publisher/package.json tools/site-publisher/
RUN yarn install --immutable

COPY . .
RUN yarn nx build api

# The build needed the dev dependencies; the runtime image must not carry them. `focus`
# reinstalls node_modules as if `@pick-a-book/api` were the only workspace, keeping its
# regular dependencies alone — nx, vite, typescript, eslint and the SWC toolchain go away.
# The workspace symlinks it leaves behind are dangling here, and unused: the bundle inlines
# those libraries. Removing them keeps the image honest about what it actually resolves.
RUN yarn workspaces focus @pick-a-book/api --production \
    && rm -rf node_modules/@pick-a-book

FROM node:26.15.1-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

# The Vite build bundles the workspace libraries into dist/main.js and leaves only npm
# dependencies external (ADR 0007), so the pruned node_modules is all the runtime needs.
# Note that `@swc/helpers` is one of those externals: the SWC transform emits calls to it
# for decorators, which is why apps/api declares it as a regular dependency and not merely
# as build tooling.
COPY --from=build /app/apps/api/dist ./dist
COPY --from=build /app/node_modules ./node_modules

# Cloud Run imposes the port through the PORT variable; 3000 is only a local default.
EXPOSE 3000
USER node
CMD ["node", "dist/main.js"]
