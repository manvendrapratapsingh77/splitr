# ═══════════════════════════════════════
# Stage 1: Base
# ═══════════════════════════════════════
FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

# ═══════════════════════════════════════
# Stage 2: Dependencies
# ═══════════════════════════════════════
FROM base AS deps
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile || pnpm install

# ═══════════════════════════════════════
# Stage 3: Development
# ═══════════════════════════════════════
FROM deps AS development
COPY . .
EXPOSE 3000
CMD ["pnpm", "dev"]

# ═══════════════════════════════════════
# Stage 4: Build
# ═══════════════════════════════════════
FROM deps AS build
COPY . .
RUN pnpm build

# ═══════════════════════════════════════
# Stage 5: Production
# ═══════════════════════════════════════
FROM node:20-alpine AS production
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

# Non-root user for security
RUN addgroup --system --gid 1001 splitr && \
    adduser --system --uid 1001 --ingroup splitr splitr

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./

USER splitr
EXPOSE 3000
ENV NODE_ENV=production

CMD ["node", "dist/index.js"]
