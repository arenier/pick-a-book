# Frontend development image: Vite dev server, hot reload. Build context is the repository
# root: `docker build -f docker/web.Dockerfile .`
#
# This is not the production image. In production, `apps/web` is a set of static files
# served from the bucket (ADR 0004), not a container.

FROM node:26.15.1-bookworm-slim
WORKDIR /app

RUN npm install -g @yarnpkg/cli-dist@4.18.0

# Every workspace manifest, as in docker/api.Dockerfile: a member missing here makes Yarn
# resolve a different graph than yarn.lock, and `--immutable` fails. CI checks the list.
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

EXPOSE 4200
CMD ["yarn", "nx", "serve", "web", "--host", "0.0.0.0", "--port", "4200"]
