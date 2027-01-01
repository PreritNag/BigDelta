FROM node:22-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY next.config.mjs postcss.config.mjs tsconfig.json eslint.config.mjs ./
COPY src ./src
COPY migrations ./migrations
COPY fixtures ./fixtures
RUN npm run build && mkdir -p data && chown -R node:node data .next
ENV REQUIRE_AUTH=true NODE_ENV=production DATABASE_PATH=/app/data/biddelta.db
USER node
EXPOSE 3000
CMD ["node","node_modules/next/dist/bin/next","start","-H","0.0.0.0"]
