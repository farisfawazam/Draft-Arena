FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/server/package.json apps/server/tsconfig.json ./apps/server/

RUN npm ci --workspace=@draft-arena/shared --workspace=@draft-arena/server

COPY packages/shared/src ./packages/shared/src
COPY apps/server/prisma ./apps/server/prisma
COPY apps/server/src ./apps/server/src

RUN npm run build -w @draft-arena/shared
RUN npx prisma generate --schema=apps/server/prisma/schema.prisma
RUN npm run build -w @draft-arena/server

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup -S nodejs && adduser -S nodeuser -G nodejs

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/server/package.json ./apps/server/package.json
COPY --from=builder /app/apps/server/prisma ./apps/server/prisma
COPY --from=builder /app/apps/server/dist ./apps/server/dist

USER nodeuser
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:4000/health || exit 1

CMD ["sh", "-c", "npx prisma db push --schema=apps/server/prisma/schema.prisma && npx tsx apps/server/prisma/seed.ts && node apps/server/dist/index.js"]
