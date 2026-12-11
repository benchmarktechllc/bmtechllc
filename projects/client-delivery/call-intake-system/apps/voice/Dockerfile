FROM node:22-slim
ENV CI=true
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY apps/voice/package.json apps/voice/
RUN pnpm install --frozen-lockfile --prod --filter @intake/voice...
COPY packages/core packages/core
COPY apps/voice apps/voice
# Fallback task file when the database is down (a named volume in Compose).
RUN mkdir -p apps/voice/data && chown node:node apps/voice/data
USER node
WORKDIR /app/apps/voice
EXPOSE 8080
CMD ["node", "--import", "tsx", "src/server.ts"]
