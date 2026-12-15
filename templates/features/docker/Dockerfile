# Run __FIRST_INSTALL__ first if no lockfile was generated (for example with --no-install).
FROM node:22-bookworm-slim AS base
WORKDIR /app

FROM base AS production-deps
COPY __INSTALL_INPUTS__ ./
__PRODUCTION_INSTALL__
__BUILD_STAGE__
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=production-deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./package.json
__APPLICATION_COPY__
EXPOSE 3000
USER node
CMD ["node", "__ENTRY_POINT__"]
