FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    GB10_BIND=127.0.0.1 \
    GB10_PORT=8787 \
    GB10_PROC_ROOT=/host/proc \
    GB10_SYS_ROOT=/host/sys \
    GB10_DATA_ROOT=/var/lib/gb10-observatory

WORKDIR /app
COPY --chown=node:node package.json ./
COPY --chown=node:node server ./server
COPY --chown=node:node public ./public
COPY --chown=node:node config.example.json ./config.example.json
COPY --chown=node:node profiles ./profiles
RUN mkdir -p /var/lib/gb10-observatory && chown node:node /var/lib/gb10-observatory

USER node
VOLUME ["/var/lib/gb10-observatory"]
EXPOSE 8787
CMD ["node", "server/index.mjs"]
