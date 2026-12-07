# Native bcrypt must be installed for Linux, never copied from Windows.
FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:22-bookworm-slim AS runner
ENV NODE_ENV=production PORT=8000
WORKDIR /app
COPY --from=dependencies --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json package-lock.json index.js router.js ./
COPY --chown=node:node config ./config
COPY --chown=node:node features ./features
COPY --chown=node:node helper ./helper
COPY --chown=node:node middleware ./middleware
COPY --chown=node:node pages ./pages
USER node
EXPOSE 8000
HEALTHCHECK NONE
CMD ["node", "index.js"]
